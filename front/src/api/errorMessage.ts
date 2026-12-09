export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null && 'data' in error) {
    const data = error.data;
    if (typeof data === 'object' && data !== null) {
      if ('error' in data && typeof data.error === 'string') return data.error;
      if ('message' in data && typeof data.message === 'string') {
        const path = 'path' in data && typeof data.path === 'string'
          ? ` (${data.path})`
          : '';
        return `${data.message}${path}`;
      }
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
