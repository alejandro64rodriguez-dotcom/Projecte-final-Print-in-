import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VerifyEmailUseCase } from './verify-email.use-case.js';
import type { VerifyEmailPort } from '../ports/auth-provider.port.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

describe('VerifyEmailUseCase', () => {
  let useCase: VerifyEmailUseCase;
  let authProvider: VerifyEmailPort;

  beforeEach(() => {
    authProvider = {
      verifyEmail: vi.fn().mockResolvedValue(undefined),
    };

    useCase = new VerifyEmailUseCase(authProvider);
  });

  it('should verify an email with a token', async () => {
    const tokenHash = 'test-token-hash';

    await useCase.execute(tokenHash);

    expect(authProvider.verifyEmail).toHaveBeenCalledExactlyOnceWith(
      tokenHash,
    );
  });

  it.each(['', '   ', '\t', '\n'])(
    'should reject an empty verification token',
    async (tokenHash) => {
      await expect(useCase.execute(tokenHash)).rejects.toMatchObject({
        code: 'INVALID_VERIFICATION_TOKEN',
      });

      expect(authProvider.verifyEmail).not.toHaveBeenCalled();
    },
  );

  it('should throw an AuthDomainError for an empty token', async () => {
    await expect(useCase.execute('')).rejects.toBeInstanceOf(
      AuthDomainError,
    );
  });

  it('should preserve the original token', async () => {
    const tokenHash = 'Test-Token-123';

    await useCase.execute(tokenHash);

    expect(authProvider.verifyEmail).toHaveBeenCalledWith(tokenHash);
  });

  it('should propagate authentication provider errors', async () => {
    const error = new Error('Verification failed');

    vi.mocked(authProvider.verifyEmail).mockRejectedValueOnce(error);

    await expect(useCase.execute('test-token')).rejects.toBe(error);
  });
});