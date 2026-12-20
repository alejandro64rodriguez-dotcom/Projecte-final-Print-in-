"use client";

import { createContext } from "react";

import type {
  CurrentSessionResponse,
  LoginInput,
  MfaChallenge,
  MfaEnrollment,
  VerifyMfaInput,
} from "../types/auth.types";

export type AuthState =
  | { readonly status: "loading" }
  | { readonly status: "anonymous" }
  | {
      readonly status: "authenticated";
      readonly currentSession: CurrentSessionResponse;
    }
  | {
      readonly status: "mfa_required";
      readonly currentSession: CurrentSessionResponse;
    }
  | {
      readonly status: "error";
      readonly error: unknown;
    };

export interface AuthContextValue {
  readonly state: AuthState;

  login(input: LoginInput): Promise<void>;

  logout(): Promise<void>;

  restoreSession(): Promise<void>;

  getAccessToken(): Promise<string | null>;

  enrollMfa(): Promise<MfaEnrollment>;

  challengeMfa(factorId: string): Promise<MfaChallenge>;

  verifyMfa(input: VerifyMfaInput): Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(
  null,
);