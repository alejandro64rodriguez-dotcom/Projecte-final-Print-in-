import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Test, type TestingModule } from '@nestjs/testing';
import { SupabaseService } from '../../infrastructure/supabase/supabase.service.js';
import { AuthModule } from './auth.module.js';
import { AUTH_TOKENS } from './auth.tokens.js';

import { SupabaseRegistrationAdapter } from './infrastructure/adapters/supabase-registration.adapter.js';
import { SupabaseSessionAdapter } from './infrastructure/adapters/supabase-session.adapter.js';
import { SupabasePasswordRecoveryAdapter } from './infrastructure/adapters/supabase-password-recovery.adapter.js';
import { SupabaseMfaAdapter } from './infrastructure/adapters/supabase-mfa.adapter.js';

import { SupabaseProfileRepository } from './infrastructure/repositories/supabase-profile.repository.js';
import { SupabaseLoginSecurityRepository } from './infrastructure/repositories/supabase-login-security.repository.js';

import { RegisterUseCase } from './application/use-cases/register.use-case.js';
import { VerifyEmailUseCase } from './application/use-cases/verify-email.use-case.js';
import { ResendVerificationEmailUseCase } from './application/use-cases/resend-verification-email.use-case.js';
import { LoginUseCase } from './application/use-cases/login.use-case.js';
import { LogoutUseCase } from './application/use-cases/logout.use-case.js';
import { RefreshSessionUseCase } from './application/use-cases/refresh-session.use-case.js';
import { ForgotPasswordUseCase } from './application/use-cases/forgot-password.use-case.js';
import { ResetPasswordUseCase } from './application/use-cases/reset-password.use-case.js';
import { EnrollMfaUseCase } from './application/use-cases/enroll-mfa.use-case.js';
import { ChallengeMfaUseCase } from './application/use-cases/challenge-mfa.use-case.js';
import { VerifyMfaUseCase } from './application/use-cases/verify-mfa.use-case.js';

describe('AuthModule', () => {
  let module: TestingModule;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AuthModule],
    })
      .overrideProvider(SupabaseService)
      .useValue({})
      .compile();
  });

  afterEach(async () => {
    await module?.close();
  });

  it('should compile the authentication module', () => {
    expect(module).toBeDefined();
  });

  it.each([
    [
      AUTH_TOKENS.REGISTRATION_PROVIDER,
      SupabaseRegistrationAdapter,
    ],
    [
      AUTH_TOKENS.SESSION_PROVIDER,
      SupabaseSessionAdapter,
    ],
    [
      AUTH_TOKENS.PASSWORD_RECOVERY_PROVIDER,
      SupabasePasswordRecoveryAdapter,
    ],
    [
      AUTH_TOKENS.MFA_PROVIDER,
      SupabaseMfaAdapter,
    ],
    [
      AUTH_TOKENS.PROFILE_REPOSITORY,
      SupabaseProfileRepository,
    ],
    [
      AUTH_TOKENS.LOGIN_SECURITY_REPOSITORY,
      SupabaseLoginSecurityRepository,
    ],
  ] as const)(
    'should resolve the correct provider for %s',
    (token, implementation) => {
      expect(module.get(token)).toBeInstanceOf(
        implementation,
      );
    },
  );

  it.each([
    [
      AUTH_TOKENS.REGISTRATION_PROVIDER,
      SupabaseRegistrationAdapter,
    ],
    [
      AUTH_TOKENS.SESSION_PROVIDER,
      SupabaseSessionAdapter,
    ],
    [
      AUTH_TOKENS.PASSWORD_RECOVERY_PROVIDER,
      SupabasePasswordRecoveryAdapter,
    ],
    [
      AUTH_TOKENS.MFA_PROVIDER,
      SupabaseMfaAdapter,
    ],
    [
      AUTH_TOKENS.PROFILE_REPOSITORY,
      SupabaseProfileRepository,
    ],
    [
      AUTH_TOKENS.LOGIN_SECURITY_REPOSITORY,
      SupabaseLoginSecurityRepository,
    ],
  ] as const)(
    'should reuse the existing provider for %s',
    (token, implementation) => {
      expect(module.get(token)).toBe(
        module.get<object>(implementation),
      );
    },
  );

  it.each([
    RegisterUseCase,
    VerifyEmailUseCase,
    ResendVerificationEmailUseCase,
    LoginUseCase,
    LogoutUseCase,
    RefreshSessionUseCase,
    ForgotPasswordUseCase,
    ResetPasswordUseCase,
    EnrollMfaUseCase,
    ChallengeMfaUseCase,
    VerifyMfaUseCase,
  ] as const)(
    'should resolve %s',
    (useCase) => {
      expect(module.get<object>(useCase)).toBeInstanceOf(
        useCase,
      );
    },
  );
});