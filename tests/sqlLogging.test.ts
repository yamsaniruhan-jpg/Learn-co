import { describe, expect, it, vi } from 'vitest';
import { logSqlFailure, logSqlWarning } from '../src/db/errors';
import { createPool } from '../src/db/index';

describe('SQL error logging', () => {
  it('does not log query parameters, messages, or unsafe codes', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      logSqlFailure('Query failed', { message: 'private data', params: ['private data'], cause: { code: 'ECONNREFUSED', message: 'private data' } });
      logSqlFailure('Query failed', { code: 'private data' });
      expect(spy.mock.calls).toEqual([
        ['[CloudSQL] Query failed (ECONNREFUSED)'],
        ['[CloudSQL] Query failed'],
      ]);
    } finally {
      spy.mockRestore();
    }
  });

  it('logs sanitized warnings for transient disconnects and handles idle pool errors without console.error', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      logSqlWarning('Idle SQL pool client evicted', { code: '57P01', message: 'terminating connection' });
      logSqlWarning('Idle SQL pool client evicted', { code: 'ERR_SOCKET_CLOSED' });

      const pool = createPool();
      pool.emit('error', Object.assign(new Error('Connection terminated unexpectedly'), { code: '57P01' }), {} as any);

      expect(errSpy).not.toHaveBeenCalled();
      expect(warnSpy.mock.calls).toEqual([
        ['[CloudSQL] Idle SQL pool client evicted (57P01)'],
        ['[CloudSQL] Idle SQL pool client evicted (ERR_SOCKET_CLOSED)'],
      ]);
    } finally {
      errSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });
});
