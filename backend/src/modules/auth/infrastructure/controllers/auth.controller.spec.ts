import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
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

  let controller: AuthController;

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

  beforeEach(() => {
    vi.resetAllMocks();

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

  it('should return the login result', async () => {
    const dto = { email, password };

    const result = {
      user: {
        id: 'user-id',
        email,
        firstName: 'John',
        lastName: 'Doe',
        role: 'user',
        emailVerified: true,
      },
      session,
    };

    login.mockResolvedValue(result);

    await expect(controller.login(dto)).resolves.toEqual(result);

    expect(login).toHaveBeenCalledExactlyOnceWith(dto);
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

    expect(forgotPassword).toHaveBeenCalledExactlyOnceWith(email);
  });

  it('should reset the password', async () => {
    const dto = {
      tokenHash: 'recovery-token',
      password,
      confirmPassword: password,
    };

    await controller.resetPassword(dto);

    expect(resetPassword).toHaveBeenCalledExactlyOnceWith(dto);
  });

  it('should refresh the session', async () => {
    refreshSession.mockResolvedValue(session);

    await expect(
      controller.refreshSession({ refreshToken }),
    ).resolves.toEqual(session);

    expect(refreshSession)
      .toHaveBeenCalledExactlyOnceWith(refreshToken);
  });

  it('should log out using the bearer token', async () => {
    await controller.logout(authorization);

    expect(logout).toHaveBeenCalledExactlyOnceWith(accessToken);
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

  it('should verify an MFA challenge', async () => {
    const dto = {
      factorId,
      challengeId,
      code: '012345',
    };

    verifyMfa.mockResolvedValue(session);

    await expect(
      controller.verifyMfa(authorization, dto),
    ).resolves.toEqual(session);

    expect(verifyMfa).toHaveBeenCalledExactlyOnceWith({
      accessToken,
      ...dto,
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
    await expect(controller.logout(header)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    expect(logout).not.toHaveBeenCalled();
  });

  it('should accept a case-insensitive bearer scheme', async () => {
    await controller.logout(`bearer ${accessToken}`);

    expect(logout).toHaveBeenCalledExactlyOnceWith(accessToken);
  });

  it('should reject MFA enrollment without authorization', async () => {
    await expect(
      controller.enrollMfa(undefined),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(enrollMfa).not.toHaveBeenCalled();
  });

  it('should reject MFA challenge without authorization', async () => {
    await expect(
      controller.challengeMfa(undefined, { factorId }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(challengeMfa).not.toHaveBeenCalled();
  });

  it('should reject MFA verification without authorization', async () => {
    await expect(
      controller.verifyMfa(undefined, {
        factorId,
        challengeId,
        code: '123456',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(verifyMfa).not.toHaveBeenCalled();
  });

  it('should propagate application errors', async () => {
    const error = new Error('Authentication failed');

    login.mockRejectedValueOnce(error);

    await expect(
      controller.login({ email, password }),
    ).rejects.toBe(error);
  });
});