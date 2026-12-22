import type { LoginSecurity } from '../../domain/entities/login-security.entity.js';

export interface FailedAttemptResult {
  readonly security: LoginSecurity;
  readonly newlyLocked: boolean;
}

export interface LoginSecurityRepositoryPort {
  findByEmail(email: string): Promise<LoginSecurity | null>;

  registerFailedAttempt(
    email: string,
    now: Date,
  ): Promise<FailedAttemptResult | null>;

  reset(userId: string): Promise<void>;
}