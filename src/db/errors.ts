// Drizzle errors can contain SQL query parameters (including personal data).
// Log only a bounded database/transport code, never the error or its cause.
function formatSafeSqlCode(error: unknown): string {
  const candidate = (error as any)?.cause?.code ?? (error as any)?.code;
  return typeof candidate === 'string' && /^[A-Z0-9_]{1,32}$/.test(candidate)
    ? ` (${candidate})`
    : '';
}

export function logSqlFailure(operation: string, error: unknown): void {
  console.error(`[CloudSQL] ${operation}${formatSafeSqlCode(error)}`);
}

export function logSqlWarning(operation: string, error: unknown): void {
  console.warn(`[CloudSQL] ${operation}${formatSafeSqlCode(error)}`);
}
