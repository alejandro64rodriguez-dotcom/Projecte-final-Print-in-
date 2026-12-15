import 'reflect-metadata';

import { beforeAll, afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { AuthModule } from '../src/modules/auth/auth.module.js';
import { AUTH_TOKENS } from '../src/modules/auth/auth.tokens.js';
import { SupabaseService } from '../src/infrastructure/supabase/supabase.service.js';
import { AuthDomainError } from '../src/modules/auth/domain/errors/auth-domain.error.js';

import { RegisterUseCase } from '../src/modules/auth/application/use-cases/register.use-case.js';
import { LoginUseCase } from '../src/modules/auth/application/use-cases/login.use-case.js';
import { VerifyEmailUseCase } from '../src/modules/auth/application/use-cases/verify-email.use-case.js';
import { ResendVerificationEmailUseCase } from '../src/modules/auth/application/use-cases/resend-verification-email.use-case.js';
import { ForgotPasswordUseCase } from '../src/modules/auth/application/use-cases/forgot-password.use-case.js';
import { ResetPasswordUseCase } from '../src/modules/auth/application/use-cases/reset-password.use-case.js';
import { RefreshSessionUseCase } from '../src/modules/auth/application/use-cases/refresh-session.use-case.js';
import { LogoutUseCase } from '../src/modules/auth/application/use-cases/logout.use-case.js';
import { EnrollMfaUseCase } from '../src/modules/auth/application/use-cases/enroll-mfa.use-case.js';
import { ChallengeMfaUseCase } from '../src/modules/auth/application/use-cases/challenge-mfa.use-case.js';
import { VerifyMfaUseCase } from '../src/modules/auth/application/use-cases/verify-mfa.use-case.js';

describe('Auth HTTP integration', () => {
  let app: INestApplication;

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

  const getUser = vi.fn();
  const findById = vi.fn();

  const email = 'user@example.com';
  const password = 'SecurePassword2026';
  const accessToken = 'test-access-token';
  const refreshToken = 'test-refresh-token';

  const userId = '550e8400-e29b-41d4-a716-446655440000';
  const factorId = '550e8400-e29b-41d4-a716-446655440001';
  const challengeId = '550e8400-e29b-41d4-a716-446655440002';

  const authorization = `Bearer ${accessToken}`;

  const registrationData = {
    email,
    password,
    confirmPassword: password,
    firstName: 'John',
    lastName: 'Doe',
  };

  const profile = {
    id: userId,
    firstName: 'John',
    lastName: 'Doe',
    role: 'user',
  };

  const session = {
    accessToken,
    refreshToken,
    expiresAt: 1800000000,
  };

  const loginResult = {
    user: {
      ...profile,
      email,
      emailVerified: true,
    },
    session,
    mfaRequirement: 'none',
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AuthModule],
    })
      .overrideProvider(SupabaseService)
      .useValue({
        createAuthClient: () => ({
          auth: { getUser },
        }),
      })
      .overrideProvider(AUTH_TOKENS.PROFILE_REPOSITORY)
      .useValue({ findById })
      .overrideProvider(RegisterUseCase)
      .useValue({ execute: register })
      .overrideProvider(LoginUseCase)
      .useValue({ execute: login })
      .overrideProvider(VerifyEmailUseCase)
      .useValue({ execute: verifyEmail })
      .overrideProvider(ResendVerificationEmailUseCase)
      .useValue({ execute: resendVerificationEmail })
      .overrideProvider(ForgotPasswordUseCase)
      .useValue({ execute: forgotPassword })
      .overrideProvider(ResetPasswordUseCase)
      .useValue({ execute: resetPassword })
      .overrideProvider(RefreshSessionUseCase)
      .useValue({ execute: refreshSession })
      .overrideProvider(LogoutUseCase)
      .useValue({ execute: logout })
      .overrideProvider(EnrollMfaUseCase)
      .useValue({ execute: enrollMfa })
      .overrideProvider(ChallengeMfaUseCase)
      .useValue({ execute: challengeMfa })
      .overrideProvider(VerifyMfaUseCase)
      .useValue({ execute: verifyMfa })
      .compile();

    app = moduleRef.createNestApplication();

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        validationError: {
          target: false,
          value: false,
        },
      }),
    );

    await app.init();
  });

  beforeEach(() => {
    vi.resetAllMocks();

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
    login.mockResolvedValue(loginResult);
    refreshSession.mockResolvedValue(session);
    verifyMfa.mockResolvedValue(session);
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('POST /auth/register', () => {
    it('should register a valid user', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send(registrationData)
        .expect(201);

      expect(register).toHaveBeenCalledExactlyOnceWith(
        registrationData,
      );
    });

    it('should reject an invalid email', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          ...registrationData,
          email: 'invalid-email',
        })
        .expect(400);

      expect(register).not.toHaveBeenCalled();
    });

    it('should reject an injected admin role', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          ...registrationData,
          role: 'admin',
        })
        .expect(400);

      expect(register).not.toHaveBeenCalled();
    });

    it('should reject missing registration fields', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({})
        .expect(400);

      expect(register).not.toHaveBeenCalled();
    });

    it('should map invalid passwords to HTTP 400', async () => {
      register.mockRejectedValueOnce(
        new AuthDomainError('PASSWORD_TOO_SHORT'),
      );

      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          ...registrationData,
          password: 'short',
          confirmPassword: 'short',
        })
        .expect(400)
        .expect({
          statusCode: 400,
          code: 'PASSWORD_TOO_SHORT',
        });
    });
  });

  describe('POST /auth/login', () => {
    it('should return the authenticated user and session', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email, password })
        .expect(200)
        .expect('Cache-Control', 'no-store')
        .expect(loginResult);

      expect(login).toHaveBeenCalledExactlyOnceWith({
        email,
        password,
      });
    });

    it('should reject invalid credentials', async () => {
      login.mockRejectedValueOnce(
        new AuthDomainError('INVALID_CREDENTIALS'),
      );

      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email, password })
        .expect(401)
        .expect({
          statusCode: 401,
          code: 'INVALID_CREDENTIALS',
        });
    });

    it('should reject an unverified email', async () => {
      login.mockRejectedValueOnce(
        new AuthDomainError('EMAIL_NOT_VERIFIED'),
      );

      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email, password })
        .expect(403)
        .expect({
          statusCode: 403,
          code: 'EMAIL_NOT_VERIFIED',
        });
    });

    it('should return HTTP 429 for locked accounts', async () => {
      login.mockRejectedValueOnce(
        new AuthDomainError('ACCOUNT_LOCKED'),
      );

      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email, password })
        .expect(429)
        .expect({
          statusCode: 429,
          code: 'ACCOUNT_LOCKED',
        });
    });

    it('should reject unexpected properties', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email,
          password,
          role: 'admin',
        })
        .expect(400);

      expect(login).not.toHaveBeenCalled();
    });

    it('should not expose unexpected internal errors', async () => {
      login.mockRejectedValueOnce(
        new Error('Sensitive internal information'),
      );

      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email, password })
        .expect(500);

      expect(response.text).not.toContain(
        'Sensitive internal information',
      );

      expect(response.body).not.toHaveProperty('stack');
    });
  });

  describe('POST /auth/verify-email', () => {
    it('should verify an email', async () => {
      await request(app.getHttpServer())
        .post('/auth/verify-email')
        .send({ tokenHash: 'verification-token' })
        .expect(204);

      expect(verifyEmail).toHaveBeenCalledExactlyOnceWith(
        'verification-token',
      );
    });

    it('should reject an invalid verification token', async () => {
      await request(app.getHttpServer())
        .post('/auth/verify-email')
        .send({ tokenHash: '' })
        .expect(400);

      expect(verifyEmail).not.toHaveBeenCalled();
    });
  });

  describe('POST /auth/resend-verification', () => {
    it('should resend the verification email', async () => {
      await request(app.getHttpServer())
        .post('/auth/resend-verification')
        .send({ email })
        .expect(204);

      expect(resendVerificationEmail)
        .toHaveBeenCalledExactlyOnceWith(email);
    });
  });

  describe('POST /auth/forgot-password', () => {
    it('should request password recovery', async () => {
      await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email })
        .expect(204);

      expect(forgotPassword)
        .toHaveBeenCalledExactlyOnceWith(email);
    });

    it('should reject invalid email addresses', async () => {
      await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: 'invalid' })
        .expect(400);

      expect(forgotPassword).not.toHaveBeenCalled();
    });
  });

  describe('POST /auth/reset-password', () => {
    const resetData = {
      tokenHash: 'recovery-token',
      password,
      confirmPassword: password,
    };

    it('should reset the password', async () => {
      await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send(resetData)
        .expect(204);

      expect(resetPassword)
        .toHaveBeenCalledExactlyOnceWith(resetData);
    });

    it('should reject mismatched passwords', async () => {
      resetPassword.mockRejectedValueOnce(
        new AuthDomainError('PASSWORDS_DO_NOT_MATCH'),
      );

      await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({
          ...resetData,
          confirmPassword: 'DifferentPassword2026',
        })
        .expect(400)
        .expect({
          statusCode: 400,
          code: 'PASSWORDS_DO_NOT_MATCH',
        });
    });
  });

  describe('POST /auth/refresh', () => {
    it('should refresh a session', async () => {
      await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken })
        .expect(200)
        .expect('Cache-Control', 'no-store')
        .expect(session);

      expect(refreshSession)
        .toHaveBeenCalledExactlyOnceWith(refreshToken);
    });

    it('should reject an invalid refresh token', async () => {
      refreshSession.mockRejectedValueOnce(
        new AuthDomainError('INVALID_REFRESH_TOKEN'),
      );

      await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refreshToken })
        .expect(401)
        .expect({
          statusCode: 401,
          code: 'INVALID_REFRESH_TOKEN',
        });
    });
  });

  describe('POST /auth/logout', () => {
    it('should validate the user before logging out', async () => {
      await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', authorization)
        .expect(204);

      expect(getUser)
        .toHaveBeenCalledExactlyOnceWith(accessToken);

      expect(findById)
        .toHaveBeenCalledExactlyOnceWith(userId, accessToken);

      expect(logout)
        .toHaveBeenCalledExactlyOnceWith(accessToken);
    });

    it('should reject invalid access tokens', async () => {
      getUser.mockResolvedValueOnce({
        data: { user: null },
        error: {
          status: 401,
          message: 'Invalid token',
        },
      });

      await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', authorization)
        .expect(401);

      expect(logout).not.toHaveBeenCalled();
    });

    it('should reject users without a profile', async () => {
      findById.mockResolvedValueOnce(null);

      await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', authorization)
        .expect(403);

      expect(logout).not.toHaveBeenCalled();
    });
  });

  describe('POST /auth/mfa/enroll', () => {
    it('should enroll an authenticated user', async () => {
      const enrollment = {
        factorId,
        qrCode: 'test-qr-code',
        secret: 'test-secret',
        uri: 'otpauth://totp/printin',
      };

      enrollMfa.mockResolvedValueOnce(enrollment);

      await request(app.getHttpServer())
        .post('/auth/mfa/enroll')
        .set('Authorization', authorization)
        .expect(201)
        .expect('Cache-Control', 'no-store')
        .expect(enrollment);

      expect(enrollMfa).toHaveBeenCalledExactlyOnceWith({
        accessToken,
      });
    });
  });

  describe('POST /auth/mfa/challenge', () => {
    it('should create an MFA challenge', async () => {
      const challenge = {
        id: challengeId,
        expiresAt: 1800000000,
      };

      challengeMfa.mockResolvedValueOnce(challenge);

      await request(app.getHttpServer())
        .post('/auth/mfa/challenge')
        .set('Authorization', authorization)
        .send({ factorId })
        .expect(200)
        .expect(challenge);

      expect(challengeMfa).toHaveBeenCalledExactlyOnceWith({
        accessToken,
        factorId,
      });
    });

    it('should reject invalid factor identifiers', async () => {
      await request(app.getHttpServer())
        .post('/auth/mfa/challenge')
        .set('Authorization', authorization)
        .send({ factorId: 'invalid-id' })
        .expect(400);

      expect(challengeMfa).not.toHaveBeenCalled();
    });
  });

  describe('POST /auth/mfa/verify', () => {
    const verificationData = {
      factorId,
      challengeId,
      code: '012345',
    };

    it('should return the upgraded session', async () => {
      await request(app.getHttpServer())
        .post('/auth/mfa/verify')
        .set('Authorization', authorization)
        .send(verificationData)
        .expect(200)
        .expect('Cache-Control', 'no-store')
        .expect(session);

      expect(verifyMfa).toHaveBeenCalledExactlyOnceWith({
        accessToken,
        ...verificationData,
      });
    });

    it('should reject invalid TOTP formats', async () => {
      await request(app.getHttpServer())
        .post('/auth/mfa/verify')
        .set('Authorization', authorization)
        .send({
          ...verificationData,
          code: '12345',
        })
        .expect(400);

      expect(verifyMfa).not.toHaveBeenCalled();
    });

    it('should reject incorrect MFA codes', async () => {
      verifyMfa.mockRejectedValueOnce(
        new AuthDomainError('INVALID_MFA_CODE'),
      );

      await request(app.getHttpServer())
        .post('/auth/mfa/verify')
        .set('Authorization', authorization)
        .send(verificationData)
        .expect(401)
        .expect({
          statusCode: 401,
          code: 'INVALID_MFA_CODE',
        });
    });
  });

  describe('Protected endpoints', () => {
    it.each([
      '/auth/logout',
      '/auth/mfa/enroll',
      '/auth/mfa/challenge',
      '/auth/mfa/verify',
    ])('should reject %s without authorization', async (path) => {
      await request(app.getHttpServer())
        .post(path)
        .expect(401);

      expect(getUser).not.toHaveBeenCalled();
      expect(logout).not.toHaveBeenCalled();
      expect(enrollMfa).not.toHaveBeenCalled();
      expect(challengeMfa).not.toHaveBeenCalled();
      expect(verifyMfa).not.toHaveBeenCalled();
    });
  });
});