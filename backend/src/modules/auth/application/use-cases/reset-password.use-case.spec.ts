import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ResetPasswordUseCase } from './reset-password.use-case.js';
import type { ResetPasswordInput } from './reset-password.use-case.js';
import type { ResetPasswordPort } from '../ports/auth-provider.port.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

describe('ResetPasswordUseCase', () => {
  let useCase: ResetPasswordUseCase;
  let authProvider: ResetPasswordPort;

  const validInput: ResetPasswordInput = {
    tokenHash: 'test-recovery-token',
    password: 'PrintinPassword2026',
    confirmPassword: 'PrintinPassword2026',
  };

  beforeEach(() => {
    authProvider = {
      resetPassword: vi.fn().mockResolvedValue(undefined),
    };

    useCase = new ResetPasswordUseCase(authProvider);
  });

  it('should reset the password with valid input', async () => {
    await useCase.execute(validInput);

    expect(
      authProvider.resetPassword,
    ).toHaveBeenCalledExactlyOnceWith({
      tokenHash: validInput.tokenHash,
      password: validInput.password,
    });
  });

  it('should accept a password with exactly 8 characters', async () => {
    const password = 'Abcde123';

    await useCase.execute({
      ...validInput,
      password,
      confirmPassword: password,
    });

    expect(
      authProvider.resetPassword,
    ).toHaveBeenCalledExactlyOnceWith({
      tokenHash: validInput.tokenHash,
      password,
    });
  });

  it.each(['', '   ', '\t', '\n'])(
    'should reject an empty recovery token',
    async (tokenHash) => {
      await expect(
        useCase.execute({
          ...validInput,
          tokenHash,
        }),
      ).rejects.toMatchObject({
        code: 'INVALID_RECOVERY_TOKEN',
      });

      expect(authProvider.resetPassword).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['Abcd123', 'PASSWORD_TOO_SHORT'],
    ['printinpassword2026', 'PASSWORD_UPPERCASE_REQUIRED'],
    ['PRINTINPASSWORD2026', 'PASSWORD_LOWERCASE_REQUIRED'],
    ['PrintinPasswordSecure', 'PASSWORD_NUMBER_REQUIRED'],
  ])('should reject an invalid password: %s', async (password, code) => {
    await expect(
      useCase.execute({
        ...validInput,
        password,
        confirmPassword: password,
      }),
    ).rejects.toMatchObject({ code });

    expect(authProvider.resetPassword).not.toHaveBeenCalled();
  });

  it('should reject mismatched passwords', async () => {
    await expect(
      useCase.execute({
        ...validInput,
        confirmPassword: 'DifferentPassword2026',
      }),
    ).rejects.toMatchObject({
      code: 'PASSWORDS_DO_NOT_MATCH',
    });

    expect(authProvider.resetPassword).not.toHaveBeenCalled();
  });

  it('should preserve the original recovery token', async () => {
    const tokenHash = 'Test-Recovery-Token-123';

    await useCase.execute({
      ...validInput,
      tokenHash,
    });

    expect(authProvider.resetPassword).toHaveBeenCalledWith({
      tokenHash,
      password: validInput.password,
    });
  });

  it('should preserve the original password', async () => {
    const password = '  PrintinPassword2026  ';

    await useCase.execute({
      ...validInput,
      password,
      confirmPassword: password,
    });

    expect(authProvider.resetPassword).toHaveBeenCalledWith({
      tokenHash: validInput.tokenHash,
      password,
    });
  });

  it('should not return an authenticated session', async () => {
    await expect(
      useCase.execute(validInput),
    ).resolves.toBeUndefined();
  });

  it.each([
    'INVALID_RECOVERY_TOKEN',
    'RECOVERY_TOKEN_EXPIRED',
    'PASSWORD_RESET_FAILED',
  ] as const)('should propagate the domain error %s', async (code) => {
    vi.mocked(authProvider.resetPassword).mockRejectedValueOnce(
      new AuthDomainError(code),
    );

    await expect(
      useCase.execute(validInput),
    ).rejects.toMatchObject({ code });
  });

  it('should propagate authentication provider errors', async () => {
    const error = new Error('Authentication provider unavailable');

    vi.mocked(authProvider.resetPassword).mockRejectedValueOnce(error);

    await expect(
      useCase.execute(validInput),
    ).rejects.toBe(error);
  });
});