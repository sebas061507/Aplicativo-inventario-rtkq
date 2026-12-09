export type ExportStatistics = {
  resumen: Record<string, unknown>;
  registros: unknown[];
};

export function downloadStatistics(
  title: string,
  data: ExportStatistics,
  format: 'pdf' | 'xlsx',
): Promise<void>;
