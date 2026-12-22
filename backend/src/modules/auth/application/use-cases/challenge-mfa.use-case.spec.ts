import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mocked } from 'vitest';
import { ChallengeMfaUseCase } from './challenge-mfa.use-case.js';
import type { ChallengeMfaInput } from './challenge-mfa.use-case.js';
import type { ChallengeMfaPort } from '../ports/mfa-provider.port.js';
import type { MfaChallenge } from '../../domain/entities/mfa.entity.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

describe('ChallengeMfaUseCase', () => {
  let useCase: ChallengeMfaUseCase;
  let mfaProvider: Mocked<ChallengeMfaPort>;

  const validInput: ChallengeMfaInput = {
    accessToken: 'test-access-token',
    factorId: 'test-factor-id',
  };

  const challenge: MfaChallenge = {
    id: 'test-challenge-id',
    expiresAt: 1800000000,
  };

  beforeEach(() => {
    mfaProvider = {
      challenge: vi.fn<ChallengeMfaPort['challenge']>()
        .mockResolvedValue(challenge),
    };

    useCase = new ChallengeMfaUseCase(mfaProvider);
  });

  it('should create an MFA challenge with valid input', async () => {
    const result = await useCase.execute(validInput);

    expect(result).toEqual(challenge);

    expect(
      mfaProvider.challenge,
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

      expect(mfaProvider.challenge).not.toHaveBeenCalled();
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

      expect(mfaProvider.challenge).not.toHaveBeenCalled();
    },
  );

  it('should throw an AuthDomainError for invalid input', async () => {
    await expect(
      useCase.execute({
        ...validInput,
        factorId: '',
      }),
    ).rejects.toBeInstanceOf(AuthDomainError);
  });

  it('should preserve the original input values', async () => {
    const input: ChallengeMfaInput = {
      accessToken: 'Test-Access-Token-123',
      factorId: 'Test-Factor-ID-456',
    };

    await useCase.execute(input);

    expect(mfaProvider.challenge).toHaveBeenCalledWith(input);
  });

  it('should return the challenge ID and expiration time', async () => {
    const result = await useCase.execute(validInput);

    expect(result.id).toBe(challenge.id);
    expect(result.expiresAt).toBe(challenge.expiresAt);
  });

  it.each([
    'INVALID_ACCESS_TOKEN',
    'SESSION_EXPIRED',
    'MFA_FACTOR_NOT_FOUND',
    'MFA_CHALLENGE_FAILED',
    'MFA_RATE_LIMIT_EXCEEDED',
  ] as const)('should propagate the domain error %s', async (code) => {
    mfaProvider.challenge.mockRejectedValueOnce(
      new AuthDomainError(code),
    );

    await expect(
      useCase.execute(validInput),
    ).rejects.toMatchObject({ code });
  });

  it('should propagate MFA provider errors', async () => {
    const error = new Error('MFA provider unavailable');

    mfaProvider.challenge.mockRejectedValueOnce(error);

    await expect(
      useCase.execute(validInput),
    ).rejects.toBe(error);
  });
});