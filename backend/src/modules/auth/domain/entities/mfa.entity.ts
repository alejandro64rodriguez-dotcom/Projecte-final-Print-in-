export type AuthAssuranceLevel = 'aal1' | 'aal2';

export type MfaFactorStatus = 'verified' | 'unverified';

export interface MfaFactor {
  readonly id: string;
  readonly type: 'totp';
  readonly status: MfaFactorStatus;
  readonly friendlyName: string | null;
}

export interface MfaAssurance {
  readonly currentLevel: AuthAssuranceLevel;
  readonly nextLevel: AuthAssuranceLevel;
}

export interface MfaEnrollment {
  readonly factorId: string;
  readonly qrCode: string;
  readonly secret: string;
  readonly uri: string;
}

export interface MfaChallenge {
  readonly id: string;
  readonly expiresAt: number;
}