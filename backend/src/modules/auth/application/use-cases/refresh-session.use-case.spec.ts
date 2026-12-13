import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RefreshSessionUseCase } from './refresh-session.use-case.js';
import type { RefreshSessionPort } from '../ports/auth-provider.port.js';
import type { Session } from '../../domain/entities/session.entity.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

describe('RefreshSessionUseCase', () => {
  let useCase: RefreshSessionUseCase;
  let authProvider: RefreshSessionPort;

  const renewedSession: Session = {
    accessToken: 'new-access-token',
    refreshToken: 'new-refresh-token',
    expiresAt: 1800000000,
  };

  beforeEach(() => {
    authProvider = {
      refreshSession: vi.fn().mockResolvedValue(renewedSession),
    };

    useCase = new RefreshSessionUseCase(authProvider);
  });

  it('should refresh a session with a valid token', async () => {
    const result = await useCase.execute('test-refresh-token');

    expect(result).toEqual(renewedSession);

    expect(
      authProvider.refreshSession,
    ).toHaveBeenCalledExactlyOnceWith('test-refresh-token');
  });

  it.each(['', '   ', '\t', '\n'])(
    'should reject an empty refresh token',
    async (token) => {
      await expect(useCase.execute(token)).rejects.toMatchObject({
        code: 'INVALID_REFRESH_TOKEN',
      });

      expect(authProvider.refreshSession).not.toHaveBeenCalled();
    },
  );

  it('should throw an AuthDomainError for an empty token', async () => {
    await expect(useCase.execute('')).rejects.toBeInstanceOf(
      AuthDomainError,
    );
  });

  it('should preserve the original refresh token', async () => {
    const token = 'Test-Refresh-Token-123';

    await useCase.execute(token);

    expect(authProvider.refreshSession).toHaveBeenCalledWith(token);
  });

  it('should return the new access and refresh tokens', async () => {
    const result = await useCase.execute('old-refresh-token');

    expect(result.accessToken).toBe('new-access-token');
    expect(result.refreshToken).toBe('new-refresh-token');
    expect(result.expiresAt).toBe(1800000000);
  });

  it.each([
    'INVALID_REFRESH_TOKEN',
    'SESSION_EXPIRED',
    'SESSION_REVOKED',
  ] as const)('should propagate the domain error %s', async (code) => {
    vi.mocked(authProvider.refreshSession).mockRejectedValueOnce(
      new AuthDomainError(code),
    );

    await expect(
      useCase.execute('test-refresh-token'),
    ).rejects.toMatchObject({ code });
  });

  it('should propagate authentication provider errors', async () => {
    const error = new Error('Authentication provider unavailable');

    vi.mocked(authProvider.refreshSession).mockRejectedValueOnce(error);

    await expect(
      useCase.execute('test-refresh-token'),
    ).rejects.toBe(error);
  });
});