import type { LoginSecurity } from '../entities/login-security.entity.js';

export class LoginSecurityService {
  private static readonly MAX_FAILED_ATTEMPTS = 5;
  private static readonly ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
  private static readonly LOCK_DURATION_MS = 15 * 60 * 1000;

  static create(userId: string): LoginSecurity {
    return {
      userId,
      failedAttempts: 0,
      firstFailedAt: null,
      lockedUntil: null,
    };
  }

  static isLocked(security: LoginSecurity, now: Date): boolean {
    return (
      security.lockedUntil !== null &&
      security.lockedUntil.getTime() > now.getTime()
    );
  }

  static registerFailedAttempt(
    security: LoginSecurity,
    now: Date,
  ): LoginSecurity {
    if (this.isLocked(security, now)) {
      return security;
    }

    const lockExpired =
      security.lockedUntil !== null &&
      security.lockedUntil.getTime() <= now.getTime();

    const windowExpired =
      security.firstFailedAt === null ||
      now.getTime() - security.firstFailedAt.getTime() >=
        this.ATTEMPT_WINDOW_MS;

    const shouldReset = lockExpired || windowExpired;

    const failedAttempts = shouldReset
      ? 1
      : security.failedAttempts + 1;

    const firstFailedAt = shouldReset
      ? now
      : security.firstFailedAt;

    const lockedUntil =
      failedAttempts >= this.MAX_FAILED_ATTEMPTS
        ? new Date(now.getTime() + this.LOCK_DURATION_MS)
        : null;

    return {
      userId: security.userId,
      failedAttempts,
      firstFailedAt,
      lockedUntil,
    };
  }

  static reset(security: LoginSecurity): LoginSecurity {
    return this.create(security.userId);
  }
}