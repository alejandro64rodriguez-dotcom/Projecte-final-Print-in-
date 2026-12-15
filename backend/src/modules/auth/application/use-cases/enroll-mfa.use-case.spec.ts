import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mocked } from 'vitest';
import { EnrollMfaUseCase } from './enroll-mfa.use-case.js';
import type { EnrollMfaPort } from '../ports/mfa-provider.port.js';
import type { MfaEnrollment } from '../../domain/entities/mfa.entity.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

describe('EnrollMfaUseCase', () => {
  let useCase: EnrollMfaUseCase;
  let mfaProvider: Mocked<EnrollMfaPort>;

  const enrollment: MfaEnrollment = {
    factorId: 'test-factor-id',
    qrCode: 'test-qr-code',
    secret: 'test-secret',
    uri: 'test-uri',
  };

  beforeEach(() => {
    mfaProvider = {
      enroll: vi.fn<EnrollMfaPort['enroll']>()
        .mockResolvedValue(enrollment),
    };

    useCase = new EnrollMfaUseCase(mfaProvider);
  });

  it('should enroll an MFA factor with a valid access token', async () => {
    const result = await useCase.execute({
      accessToken: 'test-access-token',
    });

    expect(result).toEqual(enrollment);

    expect(mfaProvider.enroll).toHaveBeenCalledExactlyOnceWith({
      accessToken: 'test-access-token',
      friendlyName: 'Printin',
    });
  });

  it.each(['', '   ', '\t', '\n'])(
    'should reject an empty access token',
    async (accessToken) => {
      await expect(
        useCase.execute({ accessToken }),
      ).rejects.toMatchObject({
        code: 'INVALID_ACCESS_TOKEN',
      });

      expect(mfaProvider.enroll).not.toHaveBeenCalled();
    },
  );

  it('should throw an AuthDomainError for an empty token', async () => {
    await expect(
      useCase.execute({ accessToken: '' }),
    ).rejects.toBeInstanceOf(AuthDomainError);
  });

  it('should preserve the original access token', async () => {
    const accessToken = 'Test-Access-Token-123';

    await useCase.execute({ accessToken });

    expect(mfaProvider.enroll).toHaveBeenCalledWith({
      accessToken,
      friendlyName: 'Printin',
    });
  });

  it('should return the enrollment data', async () => {
    const result = await useCase.execute({
      accessToken: 'test-access-token',
    });

    expect(result.factorId).toBe(enrollment.factorId);
    expect(result.qrCode).toBe(enrollment.qrCode);
    expect(result.secret).toBe(enrollment.secret);
    expect(result.uri).toBe(enrollment.uri);
  });

  it.each([
    'INVALID_ACCESS_TOKEN',
    'SESSION_EXPIRED',
    'MFA_ENROLLMENT_FAILED',
    'MFA_FACTOR_LIMIT_EXCEEDED',
    'MFA_RATE_LIMIT_EXCEEDED',
  ] as const)('should propagate the domain error %s', async (code) => {
    mfaProvider.enroll.mockRejectedValueOnce(
      new AuthDomainError(code),
    );

    await expect(
      useCase.execute({
        accessToken: 'test-access-token',
      }),
    ).rejects.toMatchObject({ code });
  });

  it('should propagate MFA provider errors', async () => {
    const error = new Error('MFA provider unavailable');

    mfaProvider.enroll.mockRejectedValueOnce(error);

    await expect(
      useCase.execute({
        accessToken: 'test-access-token',
      }),
    ).rejects.toBe(error);
  });
});