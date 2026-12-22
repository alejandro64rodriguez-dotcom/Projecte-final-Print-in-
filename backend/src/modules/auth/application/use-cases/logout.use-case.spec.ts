import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LogoutUseCase } from './logout.use-case.js';
import type { LogoutPort } from '../ports/auth-provider.port.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

describe('LogoutUseCase', () => {
  let useCase: LogoutUseCase;
  let authProvider: LogoutPort;

  beforeEach(() => {
    authProvider = {
      logout: vi.fn().mockResolvedValue(undefined),
    };

    useCase = new LogoutUseCase(authProvider);
  });

  it('should log out with a valid token', async () => {
    const accessToken = 'test-access-token';

    await expect(useCase.execute(accessToken)).resolves.toBeUndefined();

    expect(authProvider.logout).toHaveBeenCalledExactlyOnceWith(
      accessToken,
    );
  });

  it.each(['', '   ', '\t', '\n'])(
    'should reject an empty access token',
    async (token) => {
      await expect(useCase.execute(token)).rejects.toMatchObject({
        code: 'INVALID_ACCESS_TOKEN',
      });

      expect(authProvider.logout).not.toHaveBeenCalled();
    },
  );

  it('should throw an AuthDomainError for an empty token', async () => {
    await expect(useCase.execute('')).rejects.toBeInstanceOf(
      AuthDomainError,
    );
  });

  it('should preserve the original access token', async () => {
    const token = 'Test-Access-Token-123';

    await useCase.execute(token);

    expect(authProvider.logout).toHaveBeenCalledWith(token);
  });

  it.each([
    'INVALID_ACCESS_TOKEN',
    'SESSION_EXPIRED',
    'SESSION_REVOKED',
  ] as const)('should propagate the domain error %s', async (code) => {
    vi.mocked(authProvider.logout).mockRejectedValueOnce(
      new AuthDomainError(code),
    );

    await expect(
      useCase.execute('test-access-token'),
    ).rejects.toMatchObject({ code });
  });

  it('should propagate authentication provider errors', async () => {
    const error = new Error('Authentication provider unavailable');

    vi.mocked(authProvider.logout).mockRejectedValueOnce(error);

    await expect(
      useCase.execute('test-access-token'),
    ).rejects.toBe(error);
  });
});