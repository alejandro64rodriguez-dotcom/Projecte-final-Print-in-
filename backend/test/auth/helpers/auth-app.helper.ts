import 'reflect-metadata';

import {
  beforeAll,
  afterAll,
  beforeEach,
  vi,
} from 'vitest';

import {
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import cookieParser from 'cookie-parser';

import { AuthModule } from '../../../src/modules/auth/auth.module.js';
import { AUTH_TOKENS } from '../../../src/modules/auth/auth.tokens.js';
import { SupabaseService } from '../../../src/infrastructure/supabase/supabase.service.js';

import { RegisterUseCase } from '../../../src/modules/auth/application/use-cases/register.use-case.js';
import { LoginUseCase } from '../../../src/modules/auth/application/use-cases/login.use-case.js';
import { VerifyEmailUseCase } from '../../../src/modules/auth/application/use-cases/verify-email.use-case.js';
import { ResendVerificationEmailUseCase } from '../../../src/modules/auth/application/use-cases/resend-verification-email.use-case.js';
import { ForgotPasswordUseCase } from '../../../src/modules/auth/application/use-cases/forgot-password.use-case.js';
import { ResetPasswordUseCase } from '../../../src/modules/auth/application/use-cases/reset-password.use-case.js';
import { RefreshSessionUseCase } from '../../../src/modules/auth/application/use-cases/refresh-session.use-case.js';
import { LogoutUseCase } from '../../../src/modules/auth/application/use-cases/logout.use-case.js';
import { EnrollMfaUseCase } from '../../../src/modules/auth/application/use-cases/enroll-mfa.use-case.js';
import { ChallengeMfaUseCase } from '../../../src/modules/auth/application/use-cases/challenge-mfa.use-case.js';
import { VerifyMfaUseCase } from '../../../src/modules/auth/application/use-cases/verify-mfa.use-case.js';

import {
  frontendOrigin,
  cookieSecret,
  csrfHeaders,
  email,
  password,
  userId,
  profile,
  loginResult,
  session,
} from './auth-fixtures.js';

import {
  getSetCookie,
  getCookiePair,
} from './auth-cookie.helper.js';

export function createAuthTestContext() {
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

  const getAssuranceLevel = vi.fn();
  const listFactors = vi.fn();

  async function loginCookie(
    rememberMe = false,
  ): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .set(csrfHeaders)
      .send({
        email,
        password,
        rememberMe,
      })
      .expect(200);

    return getCookiePair(
      getSetCookie(response.headers['set-cookie']),
    );
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AuthModule],
    })
      .overrideProvider(ConfigService)
      .useValue(
        new ConfigService({
          NODE_ENV: 'test',
          FRONTEND_URL: frontendOrigin,
          AUTH_COOKIE_SECRET: cookieSecret,
        }),
      )
      .overrideProvider(SupabaseService)
      .useValue({
        createAuthClient: () => ({
          auth: { getUser },
        }),
      })
      .overrideProvider(AUTH_TOKENS.PROFILE_REPOSITORY)
      .useValue({ findById })
      .overrideProvider(AUTH_TOKENS.MFA_PROVIDER)
      .useValue({
        getAssuranceLevel,
        listFactors,
      })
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

    app.use(cookieParser(cookieSecret));

    app.enableCors({
      origin: frontendOrigin,
      credentials: true,
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'X-CSRF-Protection',
      ],
    });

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
          email,
          email_confirmed_at:
            '2026-12-15T12:00:00Z',
        },
      },
      error: null,
    });

    findById.mockResolvedValue(profile);
    login.mockResolvedValue(loginResult);
    refreshSession.mockResolvedValue(session);
    verifyMfa.mockResolvedValue(session);

    getAssuranceLevel.mockResolvedValue({
      currentLevel: 'aal1',
      nextLevel: 'aal1',
    });

    listFactors.mockResolvedValue([]);
  });

  afterAll(async () => {
    await app?.close();
  });

  return {
    getHttpServer: () => app.getHttpServer(),
    loginCookie,
    register,
    login,
    verifyEmail,
    resendVerificationEmail,
    forgotPassword,
    resetPassword,
    refreshSession,
    logout,
    enrollMfa,
    challengeMfa,
    verifyMfa,
    getUser,
    findById,
    getAssuranceLevel,
    listFactors,
  };
}