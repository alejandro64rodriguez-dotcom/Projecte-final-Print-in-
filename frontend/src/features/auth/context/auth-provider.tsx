"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  AuthContext,
  type AuthContextValue,
  type AuthState,
} from "./auth.context";

import {
  createSessionManager,
  type SessionManager,
} from "../services/session-manager.service";

import { createSessionService } from "../services/session.service";
import { createMfaService } from "../services/mfa.service";
import { createTokenStore } from "../store/token.store";

import type {
  CurrentSessionResponse,
  LoginInput,
  VerifyMfaInput,
} from "../types/auth.types";

interface AuthProviderProps {
  readonly children: ReactNode;
  readonly manager?: SessionManager;
}

function resolveAuthState(
  currentSession: CurrentSessionResponse | null,
): AuthState {
  if (!currentSession) {
    return { status: "anonymous" };
  }

  if (currentSession.mfaRequirement !== "none") {
    return {
      status: "mfa_required",
      currentSession,
    };
  }

  return {
    status: "authenticated",
    currentSession,
  };
}

export function AuthProvider({
  children,
  manager,
}: AuthProviderProps) {
  const [sessionManager] = useState<SessionManager>(
    () =>
      manager ??
      createSessionManager({
        sessionService: createSessionService(),
        mfaService: createMfaService(),
        tokenStore: createTokenStore(),
      }),
  );

  const [state, setState] = useState<AuthState>({
    status: "loading",
  });

  const operationVersion = useRef(0);

  useEffect(() => {
    const version = ++operationVersion.current;

    void sessionManager.restoreSession().then(
      (currentSession) => {
        if (version === operationVersion.current) {
          setState(resolveAuthState(currentSession));
        }
      },
      (error: unknown) => {
        if (version === operationVersion.current) {
          setState({
            status: "error",
            error,
          });
        }
      },
    );

    return () => {
      operationVersion.current += 1;
    };
  }, [sessionManager]);

  const restoreSession = useCallback(async () => {
    const version = ++operationVersion.current;

    setState({ status: "loading" });

    try {
      const currentSession =
        await sessionManager.restoreSession();

      if (version === operationVersion.current) {
        setState(resolveAuthState(currentSession));
      }
    } catch (error) {
      if (version === operationVersion.current) {
        setState({
          status: "error",
          error,
        });
      }
    }
  }, [sessionManager]);

  const reconcileFailedOperation = useCallback(
    async (version: number, error: unknown) => {
      try {
        const accessToken =
          await sessionManager.getAccessToken();

        if (
          version === operationVersion.current &&
          !accessToken
        ) {
          setState((previousState) => {
            if (
              previousState.status === "authenticated" ||
              previousState.status === "mfa_required"
            ) {
              return {
                status: "error",
                error,
              };
            }

            return { status: "anonymous" };
          });
        }
      } catch {
        // Preserve the existing state if the token check fails.
      }
    },
    [sessionManager],
  );

  const login = useCallback(
    async (input: LoginInput) => {
      const version = ++operationVersion.current;

      try {
        const currentSession =
          await sessionManager.login(input);

        if (version === operationVersion.current) {
          setState(resolveAuthState(currentSession));
        }
      } catch (error) {
        await reconcileFailedOperation(version, error);

        throw error;
      }
    },
    [sessionManager, reconcileFailedOperation],
  );

  const logout = useCallback(async () => {
    operationVersion.current += 1;

    setState({ status: "anonymous" });

    await sessionManager.logout();
  }, [sessionManager]);

  const getAccessToken = useCallback(async () => {
    const version = operationVersion.current;

    const accessToken =
      await sessionManager.getAccessToken();

    if (version !== operationVersion.current) {
      return null;
    }

    if (!accessToken) {
      setState((previousState) => {
        if (
          previousState.status === "authenticated" ||
          previousState.status === "mfa_required"
        ) {
          return { status: "anonymous" };
        }

        return previousState;
      });
    }

    return accessToken;
  }, [sessionManager]);

  const verifyMfa = useCallback(
    async (input: VerifyMfaInput) => {
      const version = ++operationVersion.current;

      try {
        const currentSession =
          await sessionManager.verifyMfa(input);

        if (version === operationVersion.current) {
          setState(resolveAuthState(currentSession));
        }
      } catch (error) {
        await reconcileFailedOperation(version, error);

        throw error;
      }
    },
    [sessionManager, reconcileFailedOperation],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      state,
      login,
      logout,
      restoreSession,
      getAccessToken,
      enrollMfa: sessionManager.enrollMfa,
      challengeMfa: sessionManager.challengeMfa,
      verifyMfa,
    }),
    [
      state,
      login,
      logout,
      restoreSession,
      getAccessToken,
      sessionManager,
      verifyMfa,
    ],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}