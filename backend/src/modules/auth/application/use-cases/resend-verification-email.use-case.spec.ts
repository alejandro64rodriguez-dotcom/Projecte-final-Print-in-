import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ResendVerificationEmailUseCase } from './resend-verification-email.use-case.js';
import type { ResendVerificationEmailPort } from '../ports/auth-provider.port.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

describe('ResendVerificationEmailUseCase', () => {
  let useCase: ResendVerificationEmailUseCase;
  let authProvider: ResendVerificationEmailPort;

  beforeEach(() => {
    authProvider = {
      resendVerificationEmail: vi.fn().mockResolvedValue(undefined),
    };

    useCase = new ResendVerificationEmailUseCase(authProvider);
  });

  it('should resend the verification email', async () => {
    await useCase.execute('user@example.com');

    expect(
      authProvider.resendVerificationEmail,
    ).toHaveBeenCalledExactlyOnceWith('user@example.com');
  });

  it('should normalize the email before resending', async () => {
    await useCase.execute('  USER@EXAMPLE.COM  ');

    expect(
      authProvider.resendVerificationEmail,
    ).toHaveBeenCalledExactlyOnceWith('user@example.com');
  });

  it.each([
    '',
    '   ',
    'invalid-email',
    'user@',
    '@example.com',
    'user@@example.com',
  ])('should reject invalid email %s', async (email) => {
    await expect(useCase.execute(email)).rejects.toMatchObject({
      code: 'INVALID_EMAIL',
    });

    expect(
      authProvider.resendVerificationEmail,
    ).not.toHaveBeenCalled();
  });

  it('should throw an AuthDomainError for an invalid email', async () => {
    await expect(useCase.execute('invalid')).rejects.toBeInstanceOf(
      AuthDomainError,
    );
  });

  it('should propagate authentication provider errors', async () => {
    const error = new Error('Provider unavailable');

    vi.mocked(
      authProvider.resendVerificationEmail,
    ).mockRejectedValueOnce(error);

    await expect(
      useCase.execute('user@example.com'),
    ).rejects.toBe(error);
  });
});