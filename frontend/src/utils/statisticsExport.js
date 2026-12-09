function flattenValue(value, prefix, record) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => flattenValue(item, `${prefix} [${index + 1}]`, record));
    return;
  }
  if (value && typeof value === 'object') {
    Object.entries(value).forEach(([key, item]) => {
      flattenValue(item, prefix ? `${prefix} / ${key}` : key, record);
    });
    return;
  }
  record[prefix] = value == null ? '' : String(value);
}

function flattenRecords(records) {
  return records.map((record) => {
    const flattened = {};
    flattenValue(record, '', flattened);
    return flattened;
  });
}

function getColumns(records) {
  return [...new Set(records.flatMap((record) => Object.keys(record)))];
}

function ascii(value) {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e]/g, ' ');
}

function pdfEscape(value) {
  return ascii(value).replace(/[\\()]/g, '\\$&');
}

function wrapLine(value, width) {
  const text = ascii(value);
  if (!text) return [''];
  const lines = [];
  for (let start = 0; start < text.length; start += width) {
    lines.push(text.slice(start, start + width));
  }
  return lines;
}

function pdfTablePages(rows, columnWidths, options = {}) {
  const pageWidth = 842;
  const left = 30;
  const tableWidth = columnWidths.reduce((total, width) => total + width, 0);
  const fontSize = options.fontSize || 6;
  const lineHeight = fontSize + 2;
  const availableHeight = options.availableHeight || 485;
  const wrapWidths = columnWidths.map((width) => Math.max(1, Math.floor((width - 6) / (fontSize * 0.52))));
  const wrappedRows = rows.map((row) => {
    const cells = columnWidths.map((_, index) => wrapLine(row[index] || '', wrapWidths[index]));
    return { cells, height: Math.max(1, ...cells.map((cell) => cell.length)) * lineHeight + 6 };
  });
  const pages = [];
  let pageRows = [];
  let usedHeight = 0;
  wrappedRows.forEach((row) => {
    if (pageRows.length && usedHeight + row.height > availableHeight) {
      pages.push(pageRows);
      pageRows = [];
      usedHeight = 0;
    }
    pageRows.push(row);
    usedHeight += row.height;
  });
  if (pageRows.length || !pages.length) pages.push(pageRows);

  return pages.map((pageRowsForPage) => {
    let y = 560;
    const commands = [];
    pageRowsForPage.forEach(({ cells, height }, rowIndex) => {
      const bottom = y - height;
      let x = left;
      columnWidths.forEach((width) => {
        commands.push(`${x} ${bottom} ${width} ${height} re S`);
        x += width;
      });
      cells.forEach((lines, cellIndex) => {
        const cellX = left + columnWidths.slice(0, cellIndex).reduce((total, width) => total + width, 0) + 3;
        lines.forEach((line, lineIndex) => {
          commands.push(`BT /F1 ${fontSize} Tf 1 0 0 1 ${cellX} ${y - 4 - fontSize - lineIndex * lineHeight} Tm (${pdfEscape(line)}) Tj ET`);
        });
      });
      y = bottom;
    });
    return { commands, pageWidth, tableWidth };
  });
}

function createPdf(title, data) {
  const records = flattenRecords(data.registros);
  const columns = getColumns(records);
  const pages = [];
  const recordHeaders = ['Registro', ...columns];
  const recordRows = records.map((record, index) => [
    String(index + 1),
    ...columns.map((column) => record[column] || '')
  ]);
  const recordWidths = Array(recordHeaders.length).fill(782 / Math.max(1, recordHeaders.length));
  const recordTablePages = pdfTablePages([recordHeaders, ...recordRows], recordWidths, { fontSize: Math.min(7, 100 / Math.max(1, recordHeaders.length)) });
  pages.push(...recordTablePages.map((table) => ({ heading: 'Registros', table })));

  const summaryRows = [
    ['Indicador', 'Cantidad'],
    ...Object.entries(data.resumen || {}).map(([label, value]) => [label, String(value)])
  ];
  pages.push(...pdfTablePages(summaryRows, [391, 391], { fontSize: 9 }).map((table) => ({ heading: 'Resumen', table })));

  const pageCount = pages.length;
  const fontId = 3 + pageCount * 2;
  const objects = new Array(fontId + 1);
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  const pageIds = pages.map((_, index) => 3 + index * 2);
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>`;

  pages.forEach((page, index) => {
    const pageId = pageIds[index];
    const contentId = pageId + 1;
    const commands = [
      '0.55 G 0.35 w',
      'BT',
      '/F1 13 Tf',
      `1 0 0 1 30 580 Tm (${pdfEscape(ascii(title))}) Tj`,
      '/F1 8 Tf',
      `1 0 0 1 30 566 Tm (${pdfEscape(`${page.heading} | Pagina ${index + 1} de ${pageCount}`)}) Tj`,
      'ET',
      ...page.table.commands
    ].join('\n');
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`;
    const streamLength = new TextEncoder().encode(commands).length;
    objects[contentId] = `<< /Length ${streamLength} >>\nstream\n${commands}\nendstream`;
  });
  objects[fontId] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';

  let document = '%PDF-1.4\n';
  const offsets = [0];
  for (let id = 1; id < objects.length; id += 1) {
    offsets.push(document.length);
    document += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xrefOffset = document.length;
  document += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    document += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  document += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([document], { type: 'application/pdf' });
}

async function createExcel(title, data) {
  const { default: ExcelJS } = await import('exceljs');
  const records = flattenRecords(data.registros);
  const columns = getColumns(records);
  const generatedAt = new Date().toLocaleString('es-CO');
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Biblioteca';
  workbook.created = new Date();
  workbook.modified = workbook.created;
  const border = {
    top: { style: 'thin', color: { argb: 'FFD9D9D9' } },
    left: { style: 'thin', color: { argb: 'FFD9D9D9' } },
    bottom: { style: 'thin', color: { argb: 'FFD9D9D9' } },
    right: { style: 'thin', color: { argb: 'FFD9D9D9' } }
  };

  const setupSheet = (worksheet, headers, rows) => {
    const columnCount = headers.length;
    worksheet.columns = headers.map((header, columnIndex) => {
      const longestValue = rows.reduce((longest, row) => (
        Math.max(longest, String(row[columnIndex] ?? '').length)
      ), String(header).length);
      return { width: Math.min(60, Math.max(12, longestValue + 2)) };
    });
    worksheet.mergeCells(1, 1, 1, columnCount);
    worksheet.getCell(1, 1).value = title;
    worksheet.getCell(1, 1).font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FF333333' } };
    worksheet.getCell(1, 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6E6E6' } };
    worksheet.getCell(1, 1).alignment = { vertical: 'middle' };
    worksheet.getRow(1).height = 26;
    worksheet.mergeCells(2, 1, 2, columnCount);
    worksheet.getCell(2, 1).value = `Generado: ${generatedAt}`;
    worksheet.getCell(2, 1).font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF666666' } };

    const headerRow = worksheet.getRow(4);
    headerRow.values = headers;
    headerRow.height = 30;
    headerRow.eachCell((cell) => {
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF333333' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6E6E6' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = border;
    });

    rows.forEach((values, index) => {
      const row = worksheet.getRow(index + 5);
      row.values = values;
      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF333333' } };
        cell.alignment = { vertical: 'top', wrapText: true };
        cell.border = border;
      });
    });

    worksheet.views = [{ state: 'frozen', ySplit: 4 }];
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber < 5) return;
      const lines = row.values.slice(1).reduce((maxLines, value, index) => {
        const width = worksheet.getColumn(index + 1).width || 12;
        const valueLines = String(value ?? '').split(/\r?\n/).reduce(
          (total, line) => total + Math.max(1, Math.ceil(line.length / width)),
          0
        );
        return Math.max(maxLines, valueLines);
      }, 1);
      row.height = Math.min(300, lines * 15);
    });
  };

  const recordsSheet = workbook.addWorksheet('Registros');
  setupSheet(recordsSheet, ['Registro', ...columns], records.map((record, index) => [
    String(index + 1),
    ...columns.map((column) => record[column] || '')
  ]));

  const summarySheet = workbook.addWorksheet('Resumen');
  setupSheet(summarySheet, ['Indicador', 'Cantidad'], Object.entries(data.resumen || {}).map(([label, value]) => [
    label,
    String(value)
  ]));

  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

export async function downloadStatistics(title, data, format) {
  if (!data || !Array.isArray(data.registros) || !data.resumen) {
    throw new Error('Las estadísticas no contienen el resumen y los registros completos.');
  }
  if (!Object.keys(data.resumen).length && !data.registros.length) {
    throw new Error('No hay estadísticas disponibles para exportar.');
  }
  const extension = format === 'pdf' ? 'pdf' : 'xlsx';
  const blob = format === 'pdf' ? createPdf(title, data) : await createExcel(title, data);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const filename = ascii(title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  link.download = `${filename}-${new Date().toISOString().slice(0, 10)}.${extension}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
