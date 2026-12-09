import React, { useState } from 'react';
import { downloadStatistics } from '../utils/statisticsExport.js';

function readableLabel(key) {
  const labels = {
    devueltoParcial: 'Devueltos parcialmente',
    devueltoParcialmente: 'Devueltos parcialmente',
    inactivas: 'Inactivas',
    inactivos: 'Inactivos',
    activos: 'Activos',
    activas: 'Activas'
  };
  if (labels[key]) return labels[key];
  return key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (letter) => letter.toUpperCase());
}

function normalizeSummary(data) {
  const summary = {};
  Object.entries(data || {}).forEach(([key, value]) => {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.entries(value).forEach(([countKey, count]) => {
        summary[readableLabel(countKey)] = count;
      });
    } else {
      summary[readableLabel(key)] = value;
    }
  });
  return summary;
}

export default function StatisticsExportButton({ title, fetchStatistics, fetchRecords }) {
  const [format, setFormat] = useState('pdf');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const exportStatistics = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetchStatistics();
      if (!response?.success || !response.data) {
        throw new Error('No se pudieron obtener las estadísticas para exportar.');
      }
      let statistics = response.data;
      if (!Array.isArray(statistics.registros) || !statistics.resumen) {
        if (!fetchRecords) {
          throw new Error('No se pudieron obtener los registros completos para exportar.');
        }
        const registros = await fetchRecords();
        if (!Array.isArray(registros)) {
          throw new Error('La lista de registros tiene un formato no válido.');
        }
        statistics = { resumen: normalizeSummary(statistics), registros };
      }
      await downloadStatistics(title, statistics, format);
    } catch (requestError) {
      setError(requestError.message || 'No se pudo generar el archivo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="statistics-export">
      <select aria-label={`Formato para exportar ${title}`} value={format} onChange={(event) => setFormat(event.target.value)}>
        <option value="pdf">PDF</option>
        <option value="xlsx">Excel (.xlsx)</option>
      </select>
      <button className="pill-button secondary" type="button" onClick={exportStatistics} disabled={loading}>
        {loading ? 'Generando...' : 'Exportar estadísticas'}
      </button>
      {error && <div className="notice error statistics-export-error" role="alert">{error}</div>}
    </div>
  );
}
