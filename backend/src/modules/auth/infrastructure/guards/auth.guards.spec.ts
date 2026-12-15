import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ForbiddenException,
  UnauthorizedException,
  ServiceUnavailableException,
  type ExecutionContext,
} from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import type { SupabaseService } from '../../../../infrastructure/supabase/supabase.service.js';
import type { ProfileRepositoryPort } from '../../application/ports/profile-repository.port.js';
import type { MfaAssurancePort } from '../../application/ports/mfa-provider.port.js';
import {
  AuthGuard,
  RolesGuard,
  MfaGuard,
  type AuthenticatedRequest,
} from './auth.guards.js';

describe('Auth guards', () => {
  const getUser = vi.fn();
  const createAuthClient = vi.fn();
  const findById = vi.fn();
  const getAssuranceLevel = vi.fn();
  const getAllAndOverride = vi.fn();

  const supabaseService = {
    createAuthClient,
  } as unknown as SupabaseService;

  const profileRepository = {
    findById,
  } as ProfileRepositoryPort;

  const mfaProvider = {
    getAssuranceLevel,
  } as MfaAssurancePort;

  const reflector = {
    getAllAndOverride,
  } as unknown as Reflector;

  const accessToken = 'test-access-token';
  const userId = 'test-user-id';

  const profile = {
    id: userId,
    firstName: 'John',
    lastName: 'Doe',
    role: 'user',
  } as const;

  let request: AuthenticatedRequest;
  let context: ExecutionContext;
  let authGuard: AuthGuard;
  let rolesGuard: RolesGuard;
  let mfaGuard: MfaGuard;

  beforeEach(() => {
    vi.resetAllMocks();

    request = {
      headers: {
        authorization: `Bearer ${accessToken}`,
      },
    } as AuthenticatedRequest;

    context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
      getHandler: () => vi.fn(),
      getClass: () => class TestController {},
    } as unknown as ExecutionContext;

    createAuthClient.mockReturnValue({
      auth: { getUser },
    });

    getUser.mockResolvedValue({
      data: {
        user: {
          id: userId,
          email_confirmed_at: '2026-12-15T12:00:00Z',
        },
      },
      error: null,
    });

    findById.mockResolvedValue(profile);

    getAssuranceLevel.mockResolvedValue({
      currentLevel: 'aal1',
      nextLevel: 'aal1',
    });

    authGuard = new AuthGuard(
      supabaseService,
      profileRepository,
    );

    rolesGuard = new RolesGuard(reflector);
    mfaGuard = new MfaGuard(mfaProvider);
  });

  describe('AuthGuard', () => {
    it('should validate the access token with Supabase', async () => {
      await authGuard.canActivate(context);

      expect(getUser).toHaveBeenCalledExactlyOnceWith(
        accessToken,
      );
    });

    it('should retrieve the authenticated user profile', async () => {
      await authGuard.canActivate(context);

      expect(findById).toHaveBeenCalledExactlyOnceWith(
        userId,
        accessToken,
      );
    });

    it('should attach the authenticated user to the request', async () => {
      await expect(
        authGuard.canActivate(context),
      ).resolves.toBe(true);

      expect(request.auth).toEqual({
        userId,
        role: 'user',
        accessToken,
      });
    });

    it.each([
      undefined,
      '',
      'Bearer',
      'Basic test-token',
      'Bearer token extra',
    ])('should reject invalid authorization: %s', async (header) => {
      request.headers.authorization = header;

      await expect(
        authGuard.canActivate(context),
      ).rejects.toBeInstanceOf(UnauthorizedException);

      expect(getUser).not.toHaveBeenCalled();
    });

    it('should reject an invalid access token', async () => {
      getUser.mockResolvedValue({
        data: { user: null },
        error: {
          status: 401,
          message: 'Invalid token',
        },
      });

      await expect(
        authGuard.canActivate(context),
      ).rejects.toBeInstanceOf(UnauthorizedException);

      expect(findById).not.toHaveBeenCalled();
    });

    it('should reject requests without an authenticated user', async () => {
      getUser.mockResolvedValue({
        data: { user: null },
        error: null,
      });

      await expect(
        authGuard.canActivate(context),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('should reject users without a verified email', async () => {
      getUser.mockResolvedValue({
        data: {
          user: {
            id: userId,
            email_confirmed_at: undefined,
          },
        },
        error: null,
      });

      await expect(
        authGuard.canActivate(context),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('should reject a missing user profile', async () => {
      findById.mockResolvedValue(null);

      await expect(
        authGuard.canActivate(context),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('should reject a mismatched user profile', async () => {
      findById.mockResolvedValue({
        ...profile,
        id: 'another-user',
      });

      await expect(
        authGuard.canActivate(context),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('should reject an unsupported role', async () => {
      findById.mockResolvedValue({
        ...profile,
        role: 'unknown',
      });

      await expect(
        authGuard.canActivate(context),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('should distinguish provider failures from invalid tokens', async () => {
      getUser.mockResolvedValue({
        data: { user: null },
        error: {
          status: 503,
          message: 'Provider unavailable',
        },
      });

      await expect(
        authGuard.canActivate(context),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    });
  });

  describe('RolesGuard', () => {
    beforeEach(() => {
      request.auth = {
        userId,
        role: 'user',
        accessToken,
      };
    });

    it('should allow access when no specific role is required', () => {
      getAllAndOverride.mockReturnValue(undefined);

      expect(rolesGuard.canActivate(context)).toBe(true);
    });

    it('should allow users with the required role', () => {
      getAllAndOverride.mockReturnValue(['user']);

      expect(rolesGuard.canActivate(context)).toBe(true);
    });

    it('should allow administrators to access admin endpoints', () => {
      request.auth = {
        userId,
        role: 'admin',
        accessToken,
      };

      getAllAndOverride.mockReturnValue(['admin']);

      expect(rolesGuard.canActivate(context)).toBe(true);
    });

    it('should reject users without the required role', () => {
      getAllAndOverride.mockReturnValue(['admin']);

      expect(() =>
        rolesGuard.canActivate(context),
      ).toThrow(ForbiddenException);
    });

    it('should reject unauthenticated requests', () => {
      delete request.auth;

      expect(() =>
        rolesGuard.canActivate(context),
      ).toThrow(UnauthorizedException);
    });
  });

  describe('MfaGuard', () => {
    it.each([
      ['user', 'aal1', 'aal1'],
      ['user', 'aal2', 'aal2'],
      ['admin', 'aal2', 'aal2'],
    ] as const)(
      'should allow %s with levels %s and %s',
      async (role, currentLevel, nextLevel) => {
        request.auth = {
          userId,
          role,
          accessToken,
        };

        getAssuranceLevel.mockResolvedValue({
          currentLevel,
          nextLevel,
        });

        await expect(
          mfaGuard.canActivate(context),
        ).resolves.toBe(true);

        expect(getAssuranceLevel)
          .toHaveBeenCalledExactlyOnceWith(accessToken);
      },
    );

    it.each([
      ['user', 'aal1', 'aal2', 'MFA_REQUIRED'],
      ['admin', 'aal1', 'aal2', 'MFA_REQUIRED'],
      ['admin', 'aal1', 'aal1', 'MFA_ENROLLMENT_REQUIRED'],
    ] as const)(
      'should reject %s with levels %s and %s',
      async (role, currentLevel, nextLevel, code) => {
        request.auth = {
          userId,
          role,
          accessToken,
        };

        getAssuranceLevel.mockResolvedValue({
          currentLevel,
          nextLevel,
        });

        await expect(
          mfaGuard.canActivate(context),
        ).rejects.toThrow(code);
      },
    );

    it('should reject revoked MFA sessions', async () => {
      request.auth = {
        userId,
        role: 'admin',
        accessToken,
      };

      getAssuranceLevel.mockResolvedValue({
        currentLevel: 'aal2',
        nextLevel: 'aal1',
      });

      await expect(
        mfaGuard.canActivate(context),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('should reject unauthenticated requests', async () => {
      await expect(
        mfaGuard.canActivate(context),
      ).rejects.toBeInstanceOf(UnauthorizedException);

      expect(getAssuranceLevel).not.toHaveBeenCalled();
    });

    it('should not authorize requests when the provider fails', async () => {
      request.auth = {
        userId,
        role: 'admin',
        accessToken,
      };

      const error = new Error('Provider unavailable');

      getAssuranceLevel.mockRejectedValue(error);

      await expect(
        mfaGuard.canActivate(context),
      ).rejects.toBe(error);
    });
  });
});