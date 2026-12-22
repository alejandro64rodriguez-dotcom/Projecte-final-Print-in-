import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SupabaseModule } from '../../infrastructure/supabase/supabase.module.js';
import { AUTH_TOKENS } from './auth.tokens.js';

import type {
  RegisterPort,
  VerifyEmailPort,
  ResendVerificationEmailPort,
  LoginPort,
  LogoutPort,
  RefreshSessionPort,
  ForgotPasswordPort,
  ResetPasswordPort,
} from './application/ports/auth-provider.port.js';

import type {
  EnrollMfaPort,
  ChallengeMfaPort,
  VerifyMfaPort,
  MfaAssurancePort,
  ListMfaFactorsPort,
} from './application/ports/mfa-provider.port.js';

import type { ProfileRepositoryPort } from './application/ports/profile-repository.port.js';
import type { LoginSecurityRepositoryPort } from './application/ports/login-security-repository.port.js';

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
import { GetCurrentSessionUseCase } from './application/use-cases/get-current-session.use-case.js';

import { AuthController } from './infrastructure/controllers/auth.controller.js';
import { AuthSessionController } from './infrastructure/controllers/auth-session.controller.js';

import { RefreshCookieService } from './infrastructure/services/refresh-cookie.service.js';
import { CsrfGuard } from './infrastructure/guards/csrf.guard.js';

import {
  AuthGuard,
  RolesGuard,
  MfaGuard,
} from './infrastructure/guards/auth.guards.js';

@Module({
  imports: [
    ConfigModule,
    SupabaseModule,
  ],

  controllers: [
    AuthController,
    AuthSessionController,
  ],

  providers: [
    SupabaseRegistrationAdapter,
    SupabaseSessionAdapter,
    SupabasePasswordRecoveryAdapter,
    SupabaseMfaAdapter,
    SupabaseProfileRepository,
    SupabaseLoginSecurityRepository,

    RefreshCookieService,

    AuthGuard,
    RolesGuard,
    MfaGuard,
    CsrfGuard,

    {
      provide: AUTH_TOKENS.REGISTRATION_PROVIDER,
      useExisting: SupabaseRegistrationAdapter,
    },
    {
      provide: AUTH_TOKENS.SESSION_PROVIDER,
      useExisting: SupabaseSessionAdapter,
    },
    {
      provide: AUTH_TOKENS.PASSWORD_RECOVERY_PROVIDER,
      useExisting: SupabasePasswordRecoveryAdapter,
    },
    {
      provide: AUTH_TOKENS.MFA_PROVIDER,
      useExisting: SupabaseMfaAdapter,
    },
    {
      provide: AUTH_TOKENS.PROFILE_REPOSITORY,
      useExisting: SupabaseProfileRepository,
    },
    {
      provide: AUTH_TOKENS.LOGIN_SECURITY_REPOSITORY,
      useExisting: SupabaseLoginSecurityRepository,
    },
    {
      provide: RegisterUseCase,
      useFactory: (provider: RegisterPort) =>
        new RegisterUseCase(provider),
      inject: [AUTH_TOKENS.REGISTRATION_PROVIDER],
    },
    {
      provide: VerifyEmailUseCase,
      useFactory: (provider: VerifyEmailPort) =>
        new VerifyEmailUseCase(provider),
      inject: [AUTH_TOKENS.REGISTRATION_PROVIDER],
    },
    {
      provide: ResendVerificationEmailUseCase,
      useFactory: (provider: ResendVerificationEmailPort) =>
        new ResendVerificationEmailUseCase(provider),
      inject: [AUTH_TOKENS.REGISTRATION_PROVIDER],
    },
    {
      provide: LoginUseCase,
      useFactory: (
        authProvider: LoginPort,
        profileRepository: ProfileRepositoryPort,
        loginSecurityRepository: LoginSecurityRepositoryPort,
        mfaProvider: MfaAssurancePort,
      ) =>
        new LoginUseCase(
          authProvider,
          profileRepository,
          loginSecurityRepository,
          mfaProvider,
        ),
      inject: [
        AUTH_TOKENS.SESSION_PROVIDER,
        AUTH_TOKENS.PROFILE_REPOSITORY,
        AUTH_TOKENS.LOGIN_SECURITY_REPOSITORY,
        AUTH_TOKENS.MFA_PROVIDER,
      ],
    },
    {
      provide: LogoutUseCase,
      useFactory: (provider: LogoutPort) =>
        new LogoutUseCase(provider),
      inject: [AUTH_TOKENS.SESSION_PROVIDER],
    },
    {
      provide: RefreshSessionUseCase,
      useFactory: (provider: RefreshSessionPort) =>
        new RefreshSessionUseCase(provider),
      inject: [AUTH_TOKENS.SESSION_PROVIDER],
    },
    {
      provide: ForgotPasswordUseCase,
      useFactory: (provider: ForgotPasswordPort) =>
        new ForgotPasswordUseCase(provider),
      inject: [AUTH_TOKENS.PASSWORD_RECOVERY_PROVIDER],
    },
    {
      provide: ResetPasswordUseCase,
      useFactory: (provider: ResetPasswordPort) =>
        new ResetPasswordUseCase(provider),
      inject: [AUTH_TOKENS.PASSWORD_RECOVERY_PROVIDER],
    },
    {
      provide: EnrollMfaUseCase,
      useFactory: (provider: EnrollMfaPort) =>
        new EnrollMfaUseCase(provider),
      inject: [AUTH_TOKENS.MFA_PROVIDER],
    },
    {
      provide: ChallengeMfaUseCase,
      useFactory: (provider: ChallengeMfaPort) =>
        new ChallengeMfaUseCase(provider),
      inject: [AUTH_TOKENS.MFA_PROVIDER],
    },
    {
      provide: VerifyMfaUseCase,
      useFactory: (provider: VerifyMfaPort) =>
        new VerifyMfaUseCase(provider),
      inject: [AUTH_TOKENS.MFA_PROVIDER],
    },
    {
      provide: GetCurrentSessionUseCase,
      useFactory: (
        provider: MfaAssurancePort & ListMfaFactorsPort,
      ) =>
        new GetCurrentSessionUseCase(provider),
      inject: [AUTH_TOKENS.MFA_PROVIDER],
    },
  ],

  exports: [
    AuthGuard,
    RolesGuard,
    MfaGuard,
    SupabaseModule,
    AUTH_TOKENS.PROFILE_REPOSITORY,
    AUTH_TOKENS.MFA_PROVIDER,
  ],
})
export class AuthModule {}