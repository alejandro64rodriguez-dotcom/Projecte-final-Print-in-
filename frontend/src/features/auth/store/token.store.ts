import type { AuthSession } from "../types/auth.types";

export interface TokenStore {
  getSession(): AuthSession | null;
  getAccessToken(): string | null;
  setSession(session: AuthSession): void;
  clear(): void;
}

export function createTokenStore(): TokenStore {
  let currentSession: AuthSession | null = null;

  return {
    getSession(): AuthSession | null {
      return currentSession;
    },

    getAccessToken(): string | null {
      return currentSession?.accessToken ?? null;
    },

    setSession(session: AuthSession): void {
      currentSession = Object.freeze({
        accessToken: session.accessToken,
        expiresAt: session.expiresAt,
      });
    },

    clear(): void {
      currentSession = null;
    },
  };
}