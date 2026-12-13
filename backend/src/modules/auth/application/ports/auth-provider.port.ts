import type { Session } from '../../domain/entities/session.entity.js';

export interface RegisterUserData {
  readonly email: string;
  readonly password: string;
  readonly firstName: string;
  readonly lastName: string;
}

export interface LoginUserData {
  readonly email: string;
  readonly password: string;
}

export interface LoginResult {
  readonly userId: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly session: Session;
}

export interface ResetPasswordData {
  readonly tokenHash: string;
  readonly password: string;
}

export interface RegisterPort {
  register(data: RegisterUserData): Promise<void>;
}

export interface VerifyEmailPort {
  verifyEmail(tokenHash: string): Promise<void>;
}

export interface ResendVerificationEmailPort {
  resendVerificationEmail(email: string): Promise<void>;
}

export interface LoginPort {
  login(data: LoginUserData): Promise<LoginResult>;
}

export interface RefreshSessionPort {
  refreshSession(refreshToken: string): Promise<Session>;
}

export interface LogoutPort {
  logout(accessToken: string): Promise<void>;
}

export interface ForgotPasswordPort {
  forgotPassword(email: string): Promise<void>;
}

export interface ResetPasswordPort {
  resetPassword(data: ResetPasswordData): Promise<void>;
}

export interface AuthProviderPort
  extends RegisterPort,
    VerifyEmailPort,
    ResendVerificationEmailPort,
    LoginPort,
    RefreshSessionPort,
    LogoutPort,
    ForgotPasswordPort,
    ResetPasswordPort {}