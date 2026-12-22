import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';

import { AuthSessionController } from './auth-session.controller.js';

import type { GetCurrentSessionUseCase } from '../../application/use-cases/get-current-session.use-case.js';
import type { AuthenticatedRequest } from '../guards/auth.guards.js';
import type { User } from '../../domain/entities/user.entity.js';

import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

describe('AuthSessionController', () => {
  let controller: AuthSessionController;

  const execute =
    vi.fn<GetCurrentSessionUseCase['execute']>();

  const accessToken = 'test-access-token';

  const user: User = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    email: 'user@example.com',
    firstName: 'John',
    lastName: 'Doe',
    role: 'user',
    emailVerified: true,
  };

  const request = {
    auth: {
      user,
      accessToken,
    },
  } as AuthenticatedRequest;

  beforeEach(() => {
    vi.resetAllMocks();

    controller = new AuthSessionController(
      { execute } as unknown as GetCurrentSessionUseCase,
    );
  });

  it('should return the current authentication state', async () => {
    const result = {
      user,
      mfaRequirement: 'none',
      mfaFactors: [],
    } as const;

    execute.mockResolvedValue(result);

    await expect(
      controller.getCurrentSession(request),
    ).resolves.toEqual(result);

    expect(execute).toHaveBeenCalledExactlyOnceWith({
      user,
      accessToken,
    });
  });

  it('should preserve the MFA enrollment requirement', async () => {
    const admin: User = {
      ...user,
      role: 'admin',
    };

    const adminRequest = {
      auth: {
        user: admin,
        accessToken,
      },
    } as AuthenticatedRequest;

    execute.mockResolvedValue({
      user: admin,
      mfaRequirement: 'enrollment_required',
      mfaFactors: [],
    });

    const result =
      await controller.getCurrentSession(adminRequest);

    expect(result.mfaRequirement).toBe(
      'enrollment_required',
    );
  });

  it('should reject unauthenticated requests', async () => {
    await expect(
      controller.getCurrentSession(
        {} as AuthenticatedRequest,
      ),
    ).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    expect(execute).not.toHaveBeenCalled();
  });

  it('should not expose the access token in the response', async () => {
    execute.mockResolvedValue({
      user,
      mfaRequirement: 'none',
      mfaFactors: [],
    });

    const result =
      await controller.getCurrentSession(request);

    expect(result).not.toHaveProperty('accessToken');
    expect(result).not.toHaveProperty('refreshToken');
  });

  it('should propagate application errors', async () => {
    const error = new AuthDomainError('SESSION_REVOKED');

    execute.mockRejectedValue(error);

    await expect(
      controller.getCurrentSession(request),
    ).rejects.toBe(error);
  });
});