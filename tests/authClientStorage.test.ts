// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { AuthClient } from '../src/services/authClient';

describe('AuthClient storage without a browser', () => {
  it('keeps session cleanup and local metadata helpers safe during SSR', () => {
    expect(() => AuthClient.clearSession()).not.toThrow();
    expect(AuthClient.getCurrentUser()).toBeNull();
    expect(() => AuthClient.setCurrentUser({ id: 'ssr-user' })).not.toThrow();
  });
});
