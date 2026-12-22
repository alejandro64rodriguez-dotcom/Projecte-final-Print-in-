import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

import { createSessionManager } from "./session-manager.service";
import { createTokenStore } from "../store/token.store";

import type {
  AuthSession,
  AuthUser,
  LoginResponse,
  CurrentSessionResponse,
} from "../types/auth.types";

describe("Session manager", () => {
  const login = vi.fn();
  const refreshSession = vi.fn();
  const logout = vi.fn();
  const getCurrentSession = vi.fn();

  const enrollMfa = vi.fn();
  const challengeMfa = vi.fn();
  const verifyMfa = vi.fn();

  const now = 1800000000;

  const credentials = {
    email: "user@example.com",
    password: "SecurePassword2026",
    rememberMe: true,
  };

  const user: AuthUser = {
    id: "user-id",
    email: credentials.email,
    firstName: "John",
    lastName: "Doe",
    role: "user",
    emailVerified: true,
  };

  const session: AuthSession = {
    accessToken: "access-token",
    expiresAt: now + 3600,
  };

  const renewedSession: AuthSession = {
    accessToken: "renewed-access-token",
    expiresAt: now + 7200,
  };

  const verifiedSession: AuthSession = {
    accessToken: "mfa-access-token",
    expiresAt: now + 3600,
  };

  const loginResponse: LoginResponse = {
    user,
    session,
    mfaRequirement: "none",
  };

  const currentSession: CurrentSessionResponse = {
    user,
    mfaRequirement: "none",
    mfaFactors: [],
  };

  const factorId = "factor-id";
  const challengeId = "challenge-id";

  const enrollment = {
    factorId,
    qrCode: "test-qr-code",
    secret: "test-secret",
    uri: "otpauth://totp/printin",
  };

  const challenge = {
    id: challengeId,
    expiresAt: now + 300,
  };

  const verificationInput = {
    factorId,
    challengeId,
    code: "012345",
  };

  const unauthorizedError = Object.assign(
    new Error("Unauthorized"),
    {
      isAxiosError: true,
      response: { status: 401 },
    },
  );

  let tokenStore: ReturnType<typeof createTokenStore>;

  let manager: ReturnType<typeof createSessionManager>;

  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(now * 1000));

    tokenStore = createTokenStore();

    manager = createSessionManager({
      sessionService: {
        login,
        refreshSession,
        logout,
        getCurrentSession,
      },
      mfaService: {
        enrollMfa,
        challengeMfa,
        verifyMfa,
      },
      tokenStore,
    });

    login.mockResolvedValue(loginResponse);
    refreshSession.mockResolvedValue(renewedSession);
    getCurrentSession.mockResolvedValue(currentSession);
    logout.mockResolvedValue(undefined);

    enrollMfa.mockResolvedValue(enrollment);
    challengeMfa.mockResolvedValue(challenge);
    verifyMfa.mockResolvedValue(verifiedSession);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("login", () => {
    it("should authenticate the user", async () => {
      await expect(
        manager.login(credentials),
      ).resolves.toEqual(currentSession);

      expect(login).toHaveBeenCalledExactlyOnceWith(
        credentials,
      );
    });

    it("should store the access token in memory", async () => {
      await manager.login(credentials);

      expect(tokenStore.getSession()).toEqual(session);
    });

    it("should return the MFA enrollment requirement", async () => {
      login.mockResolvedValue({
        ...loginResponse,
        mfaRequirement: "enrollment_required",
      });

      await expect(
        manager.login(credentials),
      ).resolves.toEqual({
        ...currentSession,
        mfaRequirement: "enrollment_required",
      });
    });

    it("should retrieve MFA factors when verification is required", async () => {
      login.mockResolvedValue({
        ...loginResponse,
        mfaRequirement: "verification_required",
      });

      const mfaState: CurrentSessionResponse = {
        user,
        mfaRequirement: "verification_required",
        mfaFactors: [
          {
            id: factorId,
            type: "totp",
            status: "verified",
            friendlyName: "Authenticator",
          },
        ],
      };

      getCurrentSession.mockResolvedValue(mfaState);

      await expect(
        manager.login(credentials),
      ).resolves.toEqual(mfaState);

      expect(getCurrentSession).toHaveBeenCalledExactlyOnceWith(
        session.accessToken,
      );
    });

    it("should propagate invalid credentials", async () => {
      login.mockRejectedValue(unauthorizedError);

      await expect(
        manager.login(credentials),
      ).rejects.toBe(unauthorizedError);

      expect(tokenStore.getSession()).toBeNull();
    });
  });

  describe("restoreSession", () => {
    it("should restore the session using the refresh cookie", async () => {
      await expect(
        manager.restoreSession(),
      ).resolves.toEqual(currentSession);

      expect(refreshSession).toHaveBeenCalledExactlyOnceWith();

      expect(getCurrentSession).toHaveBeenCalledExactlyOnceWith(
        renewedSession.accessToken,
      );

      expect(tokenStore.getSession()).toEqual(renewedSession);
    });

    it("should reuse an existing valid access token", async () => {
      tokenStore.setSession(session);

      await manager.restoreSession();

      expect(refreshSession).not.toHaveBeenCalled();

      expect(getCurrentSession).toHaveBeenCalledExactlyOnceWith(
        session.accessToken,
      );
    });

    it("should return null when no valid session exists", async () => {
      refreshSession.mockRejectedValue(unauthorizedError);

      await expect(
        manager.restoreSession(),
      ).resolves.toBeNull();

      expect(tokenStore.getSession()).toBeNull();
      expect(getCurrentSession).not.toHaveBeenCalled();
    });

    it("should propagate network errors", async () => {
      const error = new Error("Network error");

      refreshSession.mockRejectedValue(error);

      await expect(
        manager.restoreSession(),
      ).rejects.toBe(error);
    });
  });

  describe("getAccessToken", () => {
    it("should return null without a restored session", async () => {
      await expect(
        manager.getAccessToken(),
      ).resolves.toBeNull();

      expect(refreshSession).not.toHaveBeenCalled();
    });

    it("should return a valid access token", async () => {
      tokenStore.setSession(session);

      await expect(
        manager.getAccessToken(),
      ).resolves.toBe(session.accessToken);

      expect(refreshSession).not.toHaveBeenCalled();
    });

    it.each([-10, 0, 15, 30])(
      "should renew a token with %i seconds remaining",
      async (remainingSeconds) => {
        tokenStore.setSession({
          ...session,
          expiresAt: now + remainingSeconds,
        });

        await expect(
          manager.getAccessToken(),
        ).resolves.toBe(renewedSession.accessToken);

        expect(tokenStore.getSession()).toEqual(renewedSession);

        expect(refreshSession).toHaveBeenCalledTimes(1);
      },
    );

    it("should avoid concurrent refresh requests", async () => {
      tokenStore.setSession({
        ...session,
        expiresAt: now,
      });

      const results = await Promise.all([
        manager.getAccessToken(),
        manager.getAccessToken(),
        manager.getAccessToken(),
      ]);

      expect(results).toEqual([
        renewedSession.accessToken,
        renewedSession.accessToken,
        renewedSession.accessToken,
      ]);

      expect(refreshSession).toHaveBeenCalledTimes(1);
    });

    it("should clear a revoked session", async () => {
      tokenStore.setSession({
        ...session,
        expiresAt: now,
      });

      refreshSession.mockRejectedValue(unauthorizedError);

      await expect(
        manager.getAccessToken(),
      ).resolves.toBeNull();

      expect(tokenStore.getSession()).toBeNull();
    });

    it("should propagate temporary refresh errors", async () => {
      tokenStore.setSession({
        ...session,
        expiresAt: now,
      });

      const error = new Error("Network error");

      refreshSession.mockRejectedValue(error);

      await expect(
        manager.getAccessToken(),
      ).rejects.toBe(error);
    });
  });

  describe("MFA", () => {
    beforeEach(() => {
      tokenStore.setSession(session);
    });

    it("should enroll an MFA factor", async () => {
      await expect(
        manager.enrollMfa(),
      ).resolves.toEqual(enrollment);

      expect(enrollMfa).toHaveBeenCalledExactlyOnceWith(
        session.accessToken,
      );
    });

    it("should create an MFA challenge", async () => {
      await expect(
        manager.challengeMfa(factorId),
      ).resolves.toEqual(challenge);

      expect(challengeMfa).toHaveBeenCalledExactlyOnceWith(
        session.accessToken,
        factorId,
      );
    });

    it("should verify an MFA challenge", async () => {
      await expect(
        manager.verifyMfa(verificationInput),
      ).resolves.toEqual(currentSession);

      expect(verifyMfa).toHaveBeenCalledExactlyOnceWith(
        session.accessToken,
        verificationInput,
      );
    });

    it("should replace the access token after verification", async () => {
      await manager.verifyMfa(verificationInput);

      expect(tokenStore.getSession()).toEqual(verifiedSession);
    });

    it("should retrieve the upgraded authentication state", async () => {
      await manager.verifyMfa(verificationInput);

      expect(getCurrentSession).toHaveBeenCalledExactlyOnceWith(
        verifiedSession.accessToken,
      );
    });

    it("should refresh an expired token before MFA enrollment", async () => {
      tokenStore.setSession({
        ...session,
        expiresAt: now,
      });

      await manager.enrollMfa();

      expect(refreshSession).toHaveBeenCalledTimes(1);

      expect(enrollMfa).toHaveBeenCalledExactlyOnceWith(
        renewedSession.accessToken,
      );
    });

    it("should reject MFA enrollment without a session", async () => {
      tokenStore.clear();

      await expect(
        manager.enrollMfa(),
      ).rejects.toThrow("INVALID_ACCESS_TOKEN");

      expect(enrollMfa).not.toHaveBeenCalled();
    });

    it("should reject MFA challenges without a session", async () => {
      tokenStore.clear();

      await expect(
        manager.challengeMfa(factorId),
      ).rejects.toThrow("INVALID_ACCESS_TOKEN");

      expect(challengeMfa).not.toHaveBeenCalled();
    });

    it("should reject MFA verification without a session", async () => {
      tokenStore.clear();

      await expect(
        manager.verifyMfa(verificationInput),
      ).rejects.toThrow("INVALID_ACCESS_TOKEN");

      expect(verifyMfa).not.toHaveBeenCalled();
    });

    it("should preserve the session when the TOTP code is rejected", async () => {
      verifyMfa.mockRejectedValue(unauthorizedError);

      await expect(
        manager.verifyMfa(verificationInput),
      ).rejects.toBe(unauthorizedError);

      expect(tokenStore.getSession()).toEqual(session);
    });

    it("should clear local state when the upgraded session cannot be retrieved", async () => {
      const error = new Error("Network error");

      getCurrentSession.mockRejectedValue(error);

      await expect(
        manager.verifyMfa(verificationInput),
      ).rejects.toBe(error);

      expect(tokenStore.getSession()).toBeNull();
    });

    it("should serialize logout after MFA verification", async () => {
      await Promise.all([
        manager.verifyMfa(verificationInput),
        manager.logout(),
      ]);

      expect(tokenStore.getSession()).toBeNull();
      expect(verifyMfa).toHaveBeenCalledTimes(1);
      expect(logout).toHaveBeenCalledTimes(1);
    });
  });

  describe("logout", () => {
    it("should close the session and clear the token store", async () => {
      tokenStore.setSession(session);

      await manager.logout();

      expect(logout).toHaveBeenCalledExactlyOnceWith();
      expect(tokenStore.getSession()).toBeNull();
    });

    it("should clear local tokens even when remote logout fails", async () => {
      tokenStore.setSession(session);

      const error = new Error("Network error");

      logout.mockRejectedValue(error);

      await expect(manager.logout()).rejects.toBe(error);

      expect(tokenStore.getSession()).toBeNull();
    });

    it("should serialize logout after an ongoing renewal", async () => {
      tokenStore.setSession({
        ...session,
        expiresAt: now,
      });

      await Promise.all([
        manager.getAccessToken(),
        manager.logout(),
      ]);

      expect(tokenStore.getSession()).toBeNull();
      expect(refreshSession).toHaveBeenCalledTimes(1);
      expect(logout).toHaveBeenCalledTimes(1);
    });
  });
});