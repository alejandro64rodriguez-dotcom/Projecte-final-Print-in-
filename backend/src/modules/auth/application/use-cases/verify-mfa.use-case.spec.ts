import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mocked } from 'vitest';
import { VerifyMfaUseCase } from './verify-mfa.use-case.js';
import type { VerifyMfaInput } from './verify-mfa.use-case.js';
import type { VerifyMfaPort } from '../ports/mfa-provider.port.js';
import type { Session } from '../../domain/entities/session.entity.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

describe('VerifyMfaUseCase', () => {
  let useCase: VerifyMfaUseCase;
  let mfaProvider: Mocked<VerifyMfaPort>;

  const validInput: VerifyMfaInput = {
    accessToken: 'test-access-token',
    factorId: 'test-factor-id',
    challengeId: 'test-challenge-id',
    code: '123456',
  };

  const verifiedSession: Session = {
    accessToken: 'new-access-token',
    refreshToken: 'new-refresh-token',
    expiresAt: 1800000000,
  };

  beforeEach(() => {
    mfaProvider = {
      verify: vi.fn<VerifyMfaPort['verify']>()
        .mockResolvedValue(verifiedSession),
    };

    useCase = new VerifyMfaUseCase(mfaProvider);
  });

  it('should verify MFA with valid input', async () => {
    const result = await useCase.execute(validInput);

    expect(result).toEqual(verifiedSession);

    expect(
      mfaProvider.verify,
    ).toHaveBeenCalledExactlyOnceWith(validInput);
  });

  it.each(['', '   ', '\t', '\n'])(
    'should reject an empty access token',
    async (accessToken) => {
      await expect(
        useCase.execute({
          ...validInput,
          accessToken,
        }),
      ).rejects.toMatchObject({
        code: 'INVALID_ACCESS_TOKEN',
      });

      expect(mfaProvider.verify).not.toHaveBeenCalled();
    },
  );

  it.each(['', '   ', '\t', '\n'])(
    'should reject an empty factor ID',
    async (factorId) => {
      await expect(
        useCase.execute({
          ...validInput,
          factorId,
        }),
      ).rejects.toMatchObject({
        code: 'INVALID_MFA_FACTOR_ID',
      });

      expect(mfaProvider.verify).not.toHaveBeenCalled();
    },
  );

  it.each(['', '   ', '\t', '\n'])(
    'should reject an empty challenge ID',
    async (challengeId) => {
      await expect(
        useCase.execute({
          ...validInput,
          challengeId,
        }),
      ).rejects.toMatchObject({
        code: 'INVALID_MFA_CHALLENGE_ID',
      });

      expect(mfaProvider.verify).not.toHaveBeenCalled();
    },
  );

  it.each([
    '',
    '12345',
    '1234567',
    'abcdef',
    '123abc',
    '12 456',
    ' 123456',
    '123456 ',
    '123456\n',
    '123.56',
    '１２３４５６',
  ])('should reject an invalid TOTP code: %s', async (code) => {
    await expect(
      useCase.execute({
        ...validInput,
        code,
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_MFA_CODE',
    });

    expect(mfaProvider.verify).not.toHaveBeenCalled();
  });

  it('should accept a code with leading zeros', async () => {
    await useCase.execute({
      ...validInput,
      code: '012345',
    });

    expect(mfaProvider.verify).toHaveBeenCalledWith({
      ...validInput,
      code: '012345',
    });
  });

  it('should accept a code containing six zeros', async () => {
    await useCase.execute({
      ...validInput,
      code: '000000',
    });

    expect(mfaProvider.verify).toHaveBeenCalledWith({
      ...validInput,
      code: '000000',
    });
  });

  it('should throw an AuthDomainError for invalid input', async () => {
    await expect(
      useCase.execute({
        ...validInput,
        code: '',
      }),
    ).rejects.toBeInstanceOf(AuthDomainError);
  });

  it('should preserve the original input values', async () => {
    const input: VerifyMfaInput = {
      accessToken: 'Test-Access-Token',
      factorId: 'Test-Factor-ID',
      challengeId: 'Test-Challenge-ID',
      code: '654321',
    };

    await useCase.execute(input);

    expect(mfaProvider.verify).toHaveBeenCalledWith(input);
  });

  it('should return the renewed session tokens', async () => {
    const result = await useCase.execute(validInput);

    expect(result.accessToken).toBe(verifiedSession.accessToken);
    expect(result.refreshToken).toBe(verifiedSession.refreshToken);
    expect(result.expiresAt).toBe(verifiedSession.expiresAt);
  });

  it.each([
    'INVALID_ACCESS_TOKEN',
    'SESSION_EXPIRED',
    'SESSION_REVOKED',
    'MFA_FACTOR_NOT_FOUND',
    'MFA_CHALLENGE_EXPIRED',
    'INVALID_MFA_CODE',
    'MFA_VERIFICATION_FAILED',
    'MFA_RATE_LIMIT_EXCEEDED',
  ] as const)('should propagate the domain error %s', async (code) => {
    mfaProvider.verify.mockRejectedValueOnce(
      new AuthDomainError(code),
    );

    await expect(
      useCase.execute(validInput),
    ).rejects.toMatchObject({ code });
  });

  it('should propagate MFA provider errors', async () => {
    const error = new Error('MFA provider unavailable');

    mfaProvider.verify.mockRejectedValueOnce(error);

    await expect(
      useCase.execute(validInput),
    ).rejects.toBe(error);
  });
});