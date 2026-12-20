import { isAxiosError } from "axios";

import type { createSessionService } from "./session.service";
import type { createMfaService } from "./mfa.service";
import type { TokenStore } from "../store/token.store";

import type {
  AuthSession,
  LoginInput,
  CurrentSessionResponse,
  MfaEnrollment,
  MfaChallenge,
  VerifyMfaInput,
} from "../types/auth.types";

const REFRESH_MARGIN_SECONDS = 30;

interface SessionManagerDependencies {
  readonly sessionService: ReturnType<typeof createSessionService>;
  readonly mfaService: ReturnType<typeof createMfaService>;
  readonly tokenStore: TokenStore;
}

function isUnauthorized(error: unknown): boolean {
  return (
    isAxiosError(error) &&
    error.response?.status === 401
  );
}

function isSessionValid(session: AuthSession): boolean {
  const now = Math.floor(Date.now() / 1000);

  return session.expiresAt > now + REFRESH_MARGIN_SECONDS;
}

export function createSessionManager({
  sessionService,
  mfaService,
  tokenStore,
}: SessionManagerDependencies) {
  let operationQueue: Promise<void> = Promise.resolve();

  function serialize<T>(
    operation: () => Promise<T>,
  ): Promise<T> {
    const result = operationQueue.then(operation);

    operationQueue = result.then(
      () => undefined,
      () => undefined,
    );

    return result;
  }

  async function getValidAccessToken(): Promise<string | null> {
    const session = tokenStore.getSession();

    if (!session) {
      return null;
    }

    if (isSessionValid(session)) {
      return session.accessToken;
    }

    try {
      const renewedSession =
        await sessionService.refreshSession();

      tokenStore.setSession(renewedSession);

      return renewedSession.accessToken;
    } catch (error) {
      if (isUnauthorized(error)) {
        tokenStore.clear();

        return null;
      }

      throw error;
    }
  }

  async function requireAccessToken(): Promise<string> {
    const accessToken = await getValidAccessToken();

    if (!accessToken) {
      throw new Error("INVALID_ACCESS_TOKEN");
    }

    return accessToken;
  }

  return {
    login(input: LoginInput): Promise<CurrentSessionResponse> {
      return serialize(async () => {
        const result = await sessionService.login(input);

        tokenStore.clear();

        const currentSession =
          result.mfaRequirement === "verification_required"
            ? await sessionService.getCurrentSession(
                result.session.accessToken,
              )
            : {
                user: result.user,
                mfaRequirement: result.mfaRequirement,
                mfaFactors: [],
              };

        tokenStore.setSession(result.session);

        return currentSession;
      });
    },

    restoreSession(): Promise<CurrentSessionResponse | null> {
      return serialize(async () => {
        try {
          const storedSession = tokenStore.getSession();

          const session =
            storedSession && isSessionValid(storedSession)
              ? storedSession
              : await sessionService.refreshSession();

          const currentSession =
            await sessionService.getCurrentSession(
              session.accessToken,
            );

          tokenStore.setSession(session);

          return currentSession;
        } catch (error) {
          tokenStore.clear();

          if (isUnauthorized(error)) {
            return null;
          }

          throw error;
        }
      });
    },

    getAccessToken(): Promise<string | null> {
      return serialize(getValidAccessToken);
    },

    enrollMfa(): Promise<MfaEnrollment> {
      return serialize(async () => {
        const accessToken = await requireAccessToken();

        return mfaService.enrollMfa(accessToken);
      });
    },

    challengeMfa(factorId: string): Promise<MfaChallenge> {
      return serialize(async () => {
        const accessToken = await requireAccessToken();

        return mfaService.challengeMfa(
          accessToken,
          factorId,
        );
      });
    },

    verifyMfa(
      input: VerifyMfaInput,
    ): Promise<CurrentSessionResponse> {
      return serialize(async () => {
        const accessToken = await requireAccessToken();

        const session = await mfaService.verifyMfa(
          accessToken,
          input,
        );

        tokenStore.clear();

        const currentSession =
          await sessionService.getCurrentSession(
            session.accessToken,
          );

        tokenStore.setSession(session);

        return currentSession;
      });
    },

    logout(): Promise<void> {
      return serialize(async () => {
        try {
          await sessionService.logout();
        } finally {
          tokenStore.clear();
        }
      });
    },
  };
}

export type SessionManager = ReturnType<
  typeof createSessionManager
>;