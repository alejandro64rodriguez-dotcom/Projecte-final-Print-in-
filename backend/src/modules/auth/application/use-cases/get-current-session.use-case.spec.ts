import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GetCurrentSessionUseCase } from './get-current-session.use-case.js';

import type {
  MfaAssurancePort,
  ListMfaFactorsPort,
} from '../ports/mfa-provider.port.js';

import type { User } from '../../domain/entities/user.entity.js';
import type { MfaFactor } from '../../domain/entities/mfa.entity.js';

import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

describe('GetCurrentSessionUseCase', () => {
  let useCase: GetCurrentSessionUseCase;

  const getAssuranceLevel =
    vi.fn<MfaAssurancePort['getAssuranceLevel']>();

  const listFactors =
    vi.fn<ListMfaFactorsPort['listFactors']>();

  const mfaProvider = {
    getAssuranceLevel,
    listFactors,
  };

  const accessToken = 'test-access-token';

  const user: User = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    email: 'user@example.com',
    firstName: 'John',
    lastName: 'Doe',
    role: 'user',
    emailVerified: true,
  };

  const verifiedFactor: MfaFactor = {
    id: '550e8400-e29b-41d4-a716-446655440001',
    type: 'totp',
    status: 'verified',
    friendlyName: 'Printin',
  };

  const unverifiedFactor: MfaFactor = {
    id: '550e8400-e29b-41d4-a716-446655440002',
    type: 'totp',
    status: 'unverified',
    friendlyName: 'Pending factor',
  };

  beforeEach(() => {
    vi.resetAllMocks();

    getAssuranceLevel.mockResolvedValue({
      currentLevel: 'aal1',
      nextLevel: 'aal1',
    });

    listFactors.mockResolvedValue([]);

    useCase = new GetCurrentSessionUseCase(mfaProvider);
  });

  it('should return the current user without an MFA requirement', async () => {
    await expect(
      useCase.execute({ user, accessToken }),
    ).resolves.toEqual({
      user,
      mfaRequirement: 'none',
      mfaFactors: [],
    });

    expect(getAssuranceLevel)
      .toHaveBeenCalledExactlyOnceWith(accessToken);

    expect(listFactors).not.toHaveBeenCalled();
  });

  it('should require MFA enrollment for administrators', async () => {
    const admin: User = {
      ...user,
      role: 'admin',
    };

    await expect(
      useCase.execute({
        user: admin,
        accessToken,
      }),
    ).resolves.toEqual({
      user: admin,
      mfaRequirement: 'enrollment_required',
      mfaFactors: [],
    });

    expect(listFactors).not.toHaveBeenCalled();
  });

  it('should return verified factors when MFA verification is required', async () => {
    getAssuranceLevel.mockResolvedValue({
      currentLevel: 'aal1',
      nextLevel: 'aal2',
    });

    listFactors.mockResolvedValue([
      verifiedFactor,
      unverifiedFactor,
    ]);

    await expect(
      useCase.execute({ user, accessToken }),
    ).resolves.toEqual({
      user,
      mfaRequirement: 'verification_required',
      mfaFactors: [verifiedFactor],
    });

    expect(listFactors)
      .toHaveBeenCalledExactlyOnceWith(accessToken);
  });

  it('should require MFA verification for administrators with enrolled factors', async () => {
    const admin: User = {
      ...user,
      role: 'admin',
    };

    getAssuranceLevel.mockResolvedValue({
      currentLevel: 'aal1',
      nextLevel: 'aal2',
    });

    listFactors.mockResolvedValue([verifiedFactor]);

    await expect(
      useCase.execute({
        user: admin,
        accessToken,
      }),
    ).resolves.toEqual({
      user: admin,
      mfaRequirement: 'verification_required',
      mfaFactors: [verifiedFactor],
    });
  });

  it('should not require additional verification for an aal2 session', async () => {
    getAssuranceLevel.mockResolvedValue({
      currentLevel: 'aal2',
      nextLevel: 'aal2',
    });

    await expect(
      useCase.execute({ user, accessToken }),
    ).resolves.toEqual({
      user,
      mfaRequirement: 'none',
      mfaFactors: [],
    });

    expect(listFactors).not.toHaveBeenCalled();
  });

  it('should allow an administrator with aal2 assurance', async () => {
    const admin: User = {
      ...user,
      role: 'admin',
    };

    getAssuranceLevel.mockResolvedValue({
      currentLevel: 'aal2',
      nextLevel: 'aal2',
    });

    await expect(
      useCase.execute({
        user: admin,
        accessToken,
      }),
    ).resolves.toEqual({
      user: admin,
      mfaRequirement: 'none',
      mfaFactors: [],
    });
  });

  it('should preserve the MFA requirement when no verified factors are returned', async () => {
    getAssuranceLevel.mockResolvedValue({
      currentLevel: 'aal1',
      nextLevel: 'aal2',
    });

    listFactors.mockResolvedValue([
      unverifiedFactor,
    ]);

    await expect(
      useCase.execute({ user, accessToken }),
    ).resolves.toEqual({
      user,
      mfaRequirement: 'verification_required',
      mfaFactors: [],
    });
  });

  it.each(['', ' ', '   '])(
    'should reject an empty access token: "%s"',
    async (invalidToken) => {
      await expect(
        useCase.execute({
          user,
          accessToken: invalidToken,
        }),
      ).rejects.toThrow(
        new AuthDomainError('INVALID_ACCESS_TOKEN'),
      );

      expect(getAssuranceLevel).not.toHaveBeenCalled();
      expect(listFactors).not.toHaveBeenCalled();
    },
  );

  it('should reject users without a verified email', async () => {
    await expect(
      useCase.execute({
        user: {
          ...user,
          emailVerified: false,
        },
        accessToken,
      }),
    ).rejects.toThrow(
      new AuthDomainError('EMAIL_NOT_VERIFIED'),
    );

    expect(getAssuranceLevel).not.toHaveBeenCalled();
  });

  it('should reject downgraded MFA sessions', async () => {
    getAssuranceLevel.mockResolvedValue({
      currentLevel: 'aal2',
      nextLevel: 'aal1',
    });

    await expect(
      useCase.execute({ user, accessToken }),
    ).rejects.toThrow(
      new AuthDomainError('SESSION_REVOKED'),
    );
  });

  it('should propagate assurance provider errors', async () => {
    const error = new Error('Provider unavailable');

    getAssuranceLevel.mockRejectedValue(error);

    await expect(
      useCase.execute({ user, accessToken }),
    ).rejects.toBe(error);
  });

  it('should propagate factor provider errors', async () => {
    const error = new Error('Factor provider unavailable');

    getAssuranceLevel.mockResolvedValue({
      currentLevel: 'aal1',
      nextLevel: 'aal2',
    });

    listFactors.mockRejectedValue(error);

    await expect(
      useCase.execute({ user, accessToken }),
    ).rejects.toBe(error);
  });
});