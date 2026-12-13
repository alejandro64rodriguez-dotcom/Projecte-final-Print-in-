import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ForgotPasswordUseCase } from './forgot-password.use-case.js';
import type { ForgotPasswordPort } from '../ports/auth-provider.port.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

describe('ForgotPasswordUseCase', () => {
  let useCase: ForgotPasswordUseCase;
  let authProvider: ForgotPasswordPort;

  beforeEach(() => {
    authProvider = {
      forgotPassword: vi.fn().mockResolvedValue(undefined),
    };

    useCase = new ForgotPasswordUseCase(authProvider);
  });

  it('should request password recovery with a valid email', async () => {
    await useCase.execute('user@example.com');

    expect(
      authProvider.forgotPassword,
    ).toHaveBeenCalledExactlyOnceWith('user@example.com');
  });

  it('should normalize the email before requesting recovery', async () => {
    await useCase.execute('  USER@EXAMPLE.COM  ');

    expect(authProvider.forgotPassword).toHaveBeenCalledWith(
      'user@example.com',
    );
  });

  it.each([
    '',
    '   ',
    'invalid-email',
    'user@',
    '@example.com',
    'user@example',
  ])('should reject an invalid email: %s', async (email) => {
    await expect(useCase.execute(email)).rejects.toMatchObject({
      code: 'INVALID_EMAIL',
    });

    expect(authProvider.forgotPassword).not.toHaveBeenCalled();
  });

  it('should not return account information', async () => {
    await expect(
      useCase.execute('user@example.com'),
    ).resolves.toBeUndefined();
  });

  it('should propagate recovery rate limit errors', async () => {
    vi.mocked(authProvider.forgotPassword).mockRejectedValueOnce(
      new AuthDomainError('RECOVERY_RATE_LIMIT_EXCEEDED'),
    );

    await expect(
      useCase.execute('user@example.com'),
    ).rejects.toMatchObject({
      code: 'RECOVERY_RATE_LIMIT_EXCEEDED',
    });
  });

  it('should propagate authentication provider errors', async () => {
    const error = new Error('Authentication provider unavailable');

    vi.mocked(authProvider.forgotPassword).mockRejectedValueOnce(error);

    await expect(
      useCase.execute('user@example.com'),
    ).rejects.toBe(error);
  });
});