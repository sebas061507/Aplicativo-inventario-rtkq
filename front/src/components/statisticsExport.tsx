import { useState } from 'react';
import { getApiErrorMessage } from '../api/errorMessage';
import { downloadStatistics } from '../utils/statisticsExport.js';

type Props = {
  title: string;
  loadStatistics: () => Promise<unknown>;
  loadRecords: () => Promise<unknown>;
};

type StatisticsData = {
  resumen: Record<string, unknown>;
  registros: unknown[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeSummary(data: Record<string, unknown>) {
  const summary: Record<string, unknown> = {};
  Object.entries(data).forEach(([key, value]) => {
    if (isRecord(value)) {
      Object.entries(value).forEach(([countKey, count]) => {
        summary[countKey] = count;
      });
    } else {
      summary[key] = value;
    }
  });
  return summary;
}

export default function StatisticsExportButton({ title, loadStatistics, loadRecords }: Props) {
  const [format, setFormat] = useState<'pdf' | 'xlsx'>('pdf');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const exportStatistics = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await loadStatistics();
      if (!isRecord(response) || response.success !== true || !isRecord(response.data)) {
        throw new Error('No se pudieron obtener las estadísticas para exportar.');
      }

      const data = response.data;
      let statistics: StatisticsData;
      if (Array.isArray(data.registros) && isRecord(data.resumen)) {
        statistics = { registros: data.registros, resumen: data.resumen };
      } else {
        const records = await loadRecords();
        if (!Array.isArray(records)) {
          throw new Error('La lista de registros tiene un formato no válido.');
        }
        statistics = { resumen: normalizeSummary(data), registros: records };
      }

      await downloadStatistics(title, statistics, format);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'No se pudo generar el archivo.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="statistics-export">
      <select
        aria-label={`Formato para exportar ${title}`}
        onChange={(event) => setFormat(event.target.value as 'pdf' | 'xlsx')}
        value={format}
      >
        <option value="pdf">PDF</option>
        <option value="xlsx">Excel</option>
      </select>
      <button className="pill-button secondary" disabled={loading} onClick={() => void exportStatistics()} type="button">
        {loading ? 'Generando...' : 'Exportar estadísticas'}
      </button>
      {error && <div className="notice error statistics-export-error" role="alert">{error}</div>}
    </div>
  );
}
