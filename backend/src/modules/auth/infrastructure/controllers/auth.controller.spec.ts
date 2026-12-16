import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthController } from './auth.controller.js';

import type { RegisterUseCase } from '../../application/use-cases/register.use-case.js';
import type { LoginUseCase } from '../../application/use-cases/login.use-case.js';
import type { VerifyEmailUseCase } from '../../application/use-cases/verify-email.use-case.js';
import type { ResendVerificationEmailUseCase } from '../../application/use-cases/resend-verification-email.use-case.js';
import type { ForgotPasswordUseCase } from '../../application/use-cases/forgot-password.use-case.js';
import type { ResetPasswordUseCase } from '../../application/use-cases/reset-password.use-case.js';
import type { RefreshSessionUseCase } from '../../application/use-cases/refresh-session.use-case.js';
import type { LogoutUseCase } from '../../application/use-cases/logout.use-case.js';
import type { EnrollMfaUseCase } from '../../application/use-cases/enroll-mfa.use-case.js';
import type { ChallengeMfaUseCase } from '../../application/use-cases/challenge-mfa.use-case.js';
import type { VerifyMfaUseCase } from '../../application/use-cases/verify-mfa.use-case.js';
import type { RefreshCookieService } from '../services/refresh-cookie.service.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

describe('AuthController', () => {
  const register = vi.fn();
  const login = vi.fn();
  const verifyEmail = vi.fn();
  const resendVerificationEmail = vi.fn();
  const forgotPassword = vi.fn();
  const resetPassword = vi.fn();
  const refreshSession = vi.fn();
  const logout = vi.fn();
  const enrollMfa = vi.fn();
  const challengeMfa = vi.fn();
  const verifyMfa = vi.fn();

  const cookieService = {
    issue: vi.fn(),
    read: vi.fn(),
    rotate: vi.fn(),
    clear: vi.fn(),
    assertSameSession: vi.fn(),
  };

  let controller: AuthController;

  const request = {} as Request;
  const response = {} as Response;

  const email = 'user@example.com';
  const password = 'SecurePassword2026';
  const accessToken = 'test-access-token';
  const authorization = `Bearer ${accessToken}`;
  const refreshToken = 'test-refresh-token';

  const factorId = '550e8400-e29b-41d4-a716-446655440000';
  const challengeId = '550e8400-e29b-41d4-a716-446655440001';

  const session = {
    accessToken,
    refreshToken,
    expiresAt: 1800000000,
  };

  const sessionResponse = {
    accessToken,
    expiresAt: session.expiresAt,
  };

  const cookiePayload = {
    sessionId: '550e8400-e29b-41d4-a716-446655440002',
    refreshToken,
    rememberUntil: null,
  };

  const user = {
    id: 'user-id',
    email,
    firstName: 'John',
    lastName: 'Doe',
    role: 'user',
    emailVerified: true,
  };

  const loginResult = {
    user,
    session,
    mfaRequirement: 'none',
  };

  const mfaDto = {
    factorId,
    challengeId,
    code: '012345',
  };

  beforeEach(() => {
    vi.resetAllMocks();

    cookieService.read.mockReturnValue(cookiePayload);

    controller = new AuthController(
      { execute: register } as unknown as RegisterUseCase,
      { execute: login } as unknown as LoginUseCase,
      { execute: verifyEmail } as unknown as VerifyEmailUseCase,
      { execute: resendVerificationEmail } as unknown as ResendVerificationEmailUseCase,
      { execute: forgotPassword } as unknown as ForgotPasswordUseCase,
      { execute: resetPassword } as unknown as ResetPasswordUseCase,
      { execute: refreshSession } as unknown as RefreshSessionUseCase,
      { execute: logout } as unknown as LogoutUseCase,
      { execute: enrollMfa } as unknown as EnrollMfaUseCase,
      { execute: challengeMfa } as unknown as ChallengeMfaUseCase,
      { execute: verifyMfa } as unknown as VerifyMfaUseCase,
      cookieService as unknown as RefreshCookieService,
    );
  });

  it('should register a user', async () => {
    const dto = {
      email,
      password,
      confirmPassword: password,
      firstName: 'John',
      lastName: 'Doe',
    };

    await controller.register(dto);

    expect(register).toHaveBeenCalledExactlyOnceWith(dto);
  });

  describe('login', () => {
    it('should return the login result without the refresh token', async () => {
      login.mockResolvedValue(loginResult);

      await expect(
        controller.login({ email, password }, response),
      ).resolves.toEqual({
        user,
        session: sessionResponse,
        mfaRequirement: 'none',
      });

      expect(login).toHaveBeenCalledExactlyOnceWith({
        email,
        password,
      });

      expect(cookieService.issue)
        .toHaveBeenCalledExactlyOnceWith(
          response,
          session,
          false,
        );
    });

    it('should allow a persistent session for regular users', async () => {
      login.mockResolvedValue(loginResult);

      await controller.login(
        { email, password, rememberMe: true },
        response,
      );

      expect(cookieService.issue)
        .toHaveBeenCalledExactlyOnceWith(
          response,
          session,
          true,
        );

      expect(login).toHaveBeenCalledExactlyOnceWith({
        email,
        password,
      });
    });

    it('should not allow persistent cookies for administrators', async () => {
      login.mockResolvedValue({
        ...loginResult,
        user: { ...user, role: 'admin' },
        mfaRequirement: 'enrollment_required',
      });

      await controller.login(
        { email, password, rememberMe: true },
        response,
      );

      expect(cookieService.issue)
        .toHaveBeenCalledExactlyOnceWith(
          response,
          session,
          false,
        );
    });

    it('should preserve the MFA requirement', async () => {
      login.mockResolvedValue({
        ...loginResult,
        mfaRequirement: 'verification_required',
      });

      const result = await controller.login(
        { email, password },
        response,
      );

      expect(result.mfaRequirement).toBe(
        'verification_required',
      );
    });

    it('should not issue a cookie when login fails', async () => {
      const error = new AuthDomainError(
        'INVALID_CREDENTIALS',
      );

      login.mockRejectedValue(error);

      await expect(
        controller.login({ email, password }, response),
      ).rejects.toBe(error);

      expect(cookieService.issue).not.toHaveBeenCalled();
    });
  });

  it('should verify an email', async () => {
    await controller.verifyEmail({
      tokenHash: 'verification-token',
    });

    expect(verifyEmail).toHaveBeenCalledExactlyOnceWith(
      'verification-token',
    );
  });

  it('should resend the verification email', async () => {
    await controller.resendVerificationEmail({ email });

    expect(resendVerificationEmail)
      .toHaveBeenCalledExactlyOnceWith(email);
  });

  it('should request password recovery', async () => {
    await controller.forgotPassword({ email });

    expect(forgotPassword)
      .toHaveBeenCalledExactlyOnceWith(email);
  });

  it('should reset the password', async () => {
    const dto = {
      tokenHash: 'recovery-token',
      password,
      confirmPassword: password,
    };

    await controller.resetPassword(dto);

    expect(resetPassword).toHaveBeenCalledExactlyOnceWith(
      dto,
    );
  });

  describe('refresh', () => {
    it('should refresh a session using the cookie', async () => {
      refreshSession.mockResolvedValue(session);

      await expect(
        controller.refreshSession(request, response),
      ).resolves.toEqual(sessionResponse);

      expect(cookieService.read)
        .toHaveBeenCalledExactlyOnceWith(request);

      expect(refreshSession)
        .toHaveBeenCalledExactlyOnceWith(refreshToken);

      expect(cookieService.rotate)
        .toHaveBeenCalledExactlyOnceWith(
          response,
          session,
          cookiePayload,
        );
    });

    it('should reject requests without a refresh cookie', async () => {
      cookieService.read.mockReturnValue(null);

      await expect(
        controller.refreshSession(request, response),
      ).rejects.toThrow('INVALID_REFRESH_TOKEN');

      expect(refreshSession).not.toHaveBeenCalled();

      expect(cookieService.clear)
        .toHaveBeenCalledExactlyOnceWith(response);
    });

    it.each([
      'INVALID_REFRESH_TOKEN',
      'SESSION_REVOKED',
      'SESSION_EXPIRED',
    ] as const)(
      'should clear the cookie when refresh fails with %s',
      async (code) => {
        const error = new AuthDomainError(code);

        refreshSession.mockRejectedValue(error);

        await expect(
          controller.refreshSession(request, response),
        ).rejects.toBe(error);

        expect(cookieService.clear)
          .toHaveBeenCalledExactlyOnceWith(response);

        expect(cookieService.rotate).not.toHaveBeenCalled();
      },
    );

    it('should preserve the cookie on unexpected refresh errors', async () => {
      const error = new Error('Network error');

      refreshSession.mockRejectedValue(error);

      await expect(
        controller.refreshSession(request, response),
      ).rejects.toBe(error);

      expect(cookieService.clear).not.toHaveBeenCalled();
      expect(cookieService.rotate).not.toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    it('should revoke the session associated with the cookie', async () => {
      refreshSession.mockResolvedValue(session);

      await controller.logout(request, response);

      expect(refreshSession)
        .toHaveBeenCalledExactlyOnceWith(refreshToken);

      expect(cookieService.assertSameSession)
        .toHaveBeenCalledExactlyOnceWith(
          accessToken,
          cookiePayload,
        );

      expect(logout)
        .toHaveBeenCalledExactlyOnceWith(accessToken);

      expect(cookieService.clear)
        .toHaveBeenCalledExactlyOnceWith(response);
    });

    it('should allow logout when the cookie is missing', async () => {
      cookieService.read.mockReturnValue(null);

      await controller.logout(request, response);

      expect(refreshSession).not.toHaveBeenCalled();
      expect(logout).not.toHaveBeenCalled();

      expect(cookieService.clear)
        .toHaveBeenCalledExactlyOnceWith(response);
    });

    it('should clear an already revoked session', async () => {
      refreshSession.mockRejectedValue(
        new AuthDomainError('SESSION_REVOKED'),
      );

      await expect(
        controller.logout(request, response),
      ).resolves.toBeUndefined();

      expect(logout).not.toHaveBeenCalled();

      expect(cookieService.clear)
        .toHaveBeenCalledExactlyOnceWith(response);
    });

    it('should clear the local cookie if remote logout fails', async () => {
      const error = new Error('Network error');

      refreshSession.mockResolvedValue(session);
      logout.mockRejectedValue(error);

      await expect(
        controller.logout(request, response),
      ).rejects.toBe(error);

      expect(cookieService.clear)
        .toHaveBeenCalledExactlyOnceWith(response);
    });

    it('should not revoke a different session', async () => {
      refreshSession.mockResolvedValue(session);

      cookieService.assertSameSession.mockImplementation(
        () => {
          throw new UnauthorizedException(
            'INVALID_ACCESS_TOKEN',
          );
        },
      );

      await expect(
        controller.logout(request, response),
      ).rejects.toThrow('INVALID_ACCESS_TOKEN');

      expect(logout).not.toHaveBeenCalled();

      expect(cookieService.clear)
        .toHaveBeenCalledExactlyOnceWith(response);
    });
  });

  it('should enroll an MFA factor', async () => {
    const enrollment = {
      factorId,
      qrCode: 'test-qr',
      secret: 'test-secret',
      uri: 'otpauth://totp/printin',
    };

    enrollMfa.mockResolvedValue(enrollment);

    await expect(
      controller.enrollMfa(authorization),
    ).resolves.toEqual(enrollment);

    expect(enrollMfa).toHaveBeenCalledExactlyOnceWith({
      accessToken,
    });
  });

  it('should create an MFA challenge', async () => {
    const challenge = {
      id: challengeId,
      expiresAt: 1800000000,
    };

    challengeMfa.mockResolvedValue(challenge);

    await expect(
      controller.challengeMfa(authorization, { factorId }),
    ).resolves.toEqual(challenge);

    expect(challengeMfa).toHaveBeenCalledExactlyOnceWith({
      accessToken,
      factorId,
    });
  });

  describe('MFA verification', () => {
    it('should verify MFA and rotate the matching cookie', async () => {
      verifyMfa.mockResolvedValue(session);

      await expect(
        controller.verifyMfa(
          authorization,
          mfaDto,
          request,
          response,
        ),
      ).resolves.toEqual(sessionResponse);

      expect(cookieService.assertSameSession)
        .toHaveBeenCalledExactlyOnceWith(
          accessToken,
          cookiePayload,
        );

      expect(verifyMfa).toHaveBeenCalledExactlyOnceWith({
        accessToken,
        ...mfaDto,
      });

      expect(cookieService.rotate)
        .toHaveBeenCalledExactlyOnceWith(
          response,
          session,
          cookiePayload,
        );
    });

    it('should reject MFA verification without a cookie', async () => {
      cookieService.read.mockReturnValue(null);

      await expect(
        controller.verifyMfa(
          authorization,
          mfaDto,
          request,
          response,
        ),
      ).rejects.toThrow('INVALID_REFRESH_TOKEN');

      expect(verifyMfa).not.toHaveBeenCalled();
      expect(cookieService.rotate).not.toHaveBeenCalled();
    });

    it('should reject MFA verification from another session', async () => {
      cookieService.assertSameSession.mockImplementation(
        () => {
          throw new UnauthorizedException(
            'INVALID_ACCESS_TOKEN',
          );
        },
      );

      await expect(
        controller.verifyMfa(
          authorization,
          mfaDto,
          request,
          response,
        ),
      ).rejects.toThrow('INVALID_ACCESS_TOKEN');

      expect(verifyMfa).not.toHaveBeenCalled();
      expect(cookieService.rotate).not.toHaveBeenCalled();
    });

    it('should not rotate the cookie when verification fails', async () => {
      const error = new AuthDomainError('INVALID_MFA_CODE');

      verifyMfa.mockRejectedValue(error);

      await expect(
        controller.verifyMfa(
          authorization,
          mfaDto,
          request,
          response,
        ),
      ).rejects.toBe(error);

      expect(cookieService.rotate).not.toHaveBeenCalled();
    });

    it('should reject MFA verification without authorization', async () => {
      await expect(
        controller.verifyMfa(
          undefined,
          mfaDto,
          request,
          response,
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);

      expect(verifyMfa).not.toHaveBeenCalled();
    });
  });

  it.each([
    undefined,
    '',
    'Bearer',
    'Bearer ',
    'Basic test-token',
    'Bearer token extra',
  ])('should reject invalid authorization: %s', async (header) => {
    await expect(
      controller.enrollMfa(header),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(enrollMfa).not.toHaveBeenCalled();
  });

  it('should accept a case-insensitive bearer scheme', async () => {
    await controller.enrollMfa(`bearer ${accessToken}`);

    expect(enrollMfa).toHaveBeenCalledExactlyOnceWith({
      accessToken,
    });
  });

  it('should reject MFA challenge without authorization', async () => {
    await expect(
      controller.challengeMfa(undefined, { factorId }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(challengeMfa).not.toHaveBeenCalled();
  });
});