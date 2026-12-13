export interface LoginSecurity {
  readonly userId: string;
  readonly failedAttempts: number;
  readonly firstFailedAt: Date | null;
  readonly lockedUntil: Date | null;
}