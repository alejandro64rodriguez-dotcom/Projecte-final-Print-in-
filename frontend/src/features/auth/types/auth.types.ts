export type UserRole = "user" | "admin";

export type MfaRequirement =
  | "none"
  | "enrollment_required"
  | "verification_required";

export type MfaFactorStatus = "verified" | "unverified";

export interface AuthUser {
  readonly id: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly role: UserRole;
  readonly emailVerified: boolean;
}

export interface AuthSession {
  readonly accessToken: string;
  readonly expiresAt: number;
}

export interface RegisterInput {
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
  readonly password: string;
  readonly confirmPassword: string;
}

export interface LoginInput {
  readonly email: string;
  readonly password: string;
  readonly rememberMe?: boolean;
}

export interface LoginResponse {
  readonly user: AuthUser;
  readonly session: AuthSession;
  readonly mfaRequirement: MfaRequirement;
}

export interface CurrentSessionResponse {
  readonly user: AuthUser;
  readonly mfaRequirement: MfaRequirement;
  readonly mfaFactors: readonly MfaFactor[];
}

export interface ResetPasswordInput {
  readonly tokenHash: string;
  readonly password: string;
  readonly confirmPassword: string;
}

export interface MfaFactor {
  readonly id: string;
  readonly type: "totp";
  readonly status: MfaFactorStatus;
  readonly friendlyName: string | null;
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

export interface VerifyMfaInput {
  readonly factorId: string;
  readonly challengeId: string;
  readonly code: string;
}