// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";

import { AuthProvider } from "./auth-provider";
import { useAuth } from "../hooks/use-auth";

import type { SessionManager } from "../services/session-manager.service";
import type { CurrentSessionResponse } from "../types/auth.types";

describe("AuthProvider", () => {
  const manager = {
    login: vi.fn<SessionManager["login"]>(),
    logout: vi.fn<SessionManager["logout"]>(),
    restoreSession: vi.fn<SessionManager["restoreSession"]>(),
    getAccessToken: vi.fn<SessionManager["getAccessToken"]>(),
    enrollMfa: vi.fn<SessionManager["enrollMfa"]>(),
    challengeMfa: vi.fn<SessionManager["challengeMfa"]>(),
    verifyMfa: vi.fn<SessionManager["verifyMfa"]>(),
  } satisfies SessionManager;

  const credentials = {
    email: "user@example.com",
    password: "SecurePassword2026",
    rememberMe: true,
  };

  const currentSession: CurrentSessionResponse = {
    user: {
      id: "user-id",
      email: credentials.email,
      firstName: "John",
      lastName: "Doe",
      role: "user",
      emailVerified: true,
    },
    mfaRequirement: "none",
    mfaFactors: [],
  };

  const mfaSession: CurrentSessionResponse = {
    ...currentSession,
    mfaRequirement: "verification_required",
    mfaFactors: [
      {
        id: "factor-id",
        type: "totp",
        status: "verified",
        friendlyName: "Authenticator",
      },
    ],
  };

  const verificationInput = {
    factorId: "factor-id",
    challengeId: "challenge-id",
    code: "012345",
  };

  function Wrapper({ children }: PropsWithChildren) {
    return (
      <AuthProvider manager={manager}>
        {children}
      </AuthProvider>
    );
  }

  function renderAuth() {
    return renderHook(() => useAuth(), {
      wrapper: Wrapper,
    });
  }

  beforeEach(() => {
    vi.resetAllMocks();

    manager.restoreSession.mockResolvedValue(null);
    manager.login.mockResolvedValue(currentSession);
    manager.logout.mockResolvedValue(undefined);
    manager.verifyMfa.mockResolvedValue(currentSession);
    manager.getAccessToken.mockResolvedValue("access-token");
  });

  it("should start with a loading state", () => {
    manager.restoreSession.mockReturnValue(
      new Promise(() => {}),
    );

    const { result } = renderAuth();

    expect(result.current.state.status).toBe("loading");
  });

  it("should become anonymous without an existing session", async () => {
    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.state.status).toBe("anonymous");
    });
  });

  it("should restore an authenticated session", async () => {
    manager.restoreSession.mockResolvedValue(currentSession);

    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.state).toEqual({
        status: "authenticated",
        currentSession,
      });
    });
  });

  it("should restore a session requiring MFA", async () => {
    manager.restoreSession.mockResolvedValue(mfaSession);

    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.state).toEqual({
        status: "mfa_required",
        currentSession: mfaSession,
      });
    });
  });

  it("should distinguish connection failures from anonymous sessions", async () => {
    const error = new Error("Network error");

    manager.restoreSession.mockRejectedValue(error);

    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.state).toEqual({
        status: "error",
        error,
      });
    });
  });

  it("should allow retrying session restoration", async () => {
    manager.restoreSession.mockRejectedValueOnce(
      new Error("Network error"),
    );

    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.state.status).toBe("error");
    });

    manager.restoreSession.mockResolvedValue(currentSession);

    await act(async () => {
      await result.current.restoreSession();
    });

    expect(result.current.state.status).toBe("authenticated");
  });

  it("should authenticate a user after login", async () => {
    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.state.status).toBe("anonymous");
    });

    await act(async () => {
      await result.current.login(credentials);
    });

    expect(result.current.state).toEqual({
      status: "authenticated",
      currentSession,
    });

    expect(manager.login).toHaveBeenCalledWith(credentials);
  });

  it("should require MFA when indicated by login", async () => {
    manager.login.mockResolvedValue(mfaSession);

    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.state.status).toBe("anonymous");
    });

    await act(async () => {
      await result.current.login(credentials);
    });

    expect(result.current.state.status).toBe("mfa_required");
  });

  it("should propagate invalid login credentials", async () => {
    const error = new Error("INVALID_CREDENTIALS");

    manager.login.mockRejectedValue(error);
    manager.getAccessToken.mockResolvedValue(null);

    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.state.status).toBe("anonymous");
    });

    await act(async () => {
      await expect(
        result.current.login(credentials),
      ).rejects.toBe(error);
    });

    expect(result.current.state.status).toBe("anonymous");
  });

  it("should enroll an MFA factor", async () => {
    const enrollment = {
      factorId: "factor-id",
      qrCode: "qr-code",
      secret: "secret",
      uri: "otpauth://totp/printin",
    };

    manager.enrollMfa.mockResolvedValue(enrollment);

    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.state.status).toBe("anonymous");
    });

    await act(async () => {
      await expect(
        result.current.enrollMfa(),
      ).resolves.toEqual(enrollment);
    });

    expect(manager.enrollMfa).toHaveBeenCalledTimes(1);
  });

  it("should create an MFA challenge", async () => {
    const challenge = {
      id: "challenge-id",
      expiresAt: 1800000000,
    };

    manager.challengeMfa.mockResolvedValue(challenge);

    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.state.status).toBe("anonymous");
    });

    await act(async () => {
      await expect(
        result.current.challengeMfa("factor-id"),
      ).resolves.toEqual(challenge);
    });

    expect(manager.challengeMfa).toHaveBeenCalledWith("factor-id");
  });

  it("should authenticate the user after MFA verification", async () => {
    manager.restoreSession.mockResolvedValue(mfaSession);

    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.state.status).toBe("mfa_required");
    });

    await act(async () => {
      await result.current.verifyMfa(verificationInput);
    });

    expect(result.current.state).toEqual({
      status: "authenticated",
      currentSession,
    });
  });

  it("should preserve pending MFA when an incorrect code is submitted", async () => {
    manager.restoreSession.mockResolvedValue(mfaSession);

    const error = new Error("INVALID_MFA_CODE");

    manager.verifyMfa.mockRejectedValue(error);

    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.state.status).toBe("mfa_required");
    });

    await act(async () => {
      await expect(
        result.current.verifyMfa(verificationInput),
      ).rejects.toBe(error);
    });

    expect(result.current.state.status).toBe("mfa_required");
  });

  it("should return the access token of an authenticated user", async () => {
    manager.restoreSession.mockResolvedValue(currentSession);

    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.state.status).toBe("authenticated");
    });

    await expect(
      result.current.getAccessToken(),
    ).resolves.toBe("access-token");
  });

  it("should become anonymous when the session is revoked", async () => {
    manager.restoreSession.mockResolvedValue(currentSession);
    manager.getAccessToken.mockResolvedValue(null);

    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.state.status).toBe("authenticated");
    });

    await act(async () => {
      await expect(
        result.current.getAccessToken(),
      ).resolves.toBeNull();
    });

    expect(result.current.state.status).toBe("anonymous");
  });

  it("should clear the authentication state after logout", async () => {
    manager.restoreSession.mockResolvedValue(currentSession);

    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.state.status).toBe("authenticated");
    });

    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.state.status).toBe("anonymous");
    expect(manager.logout).toHaveBeenCalledTimes(1);
  });

  it("should clear local authentication even when logout fails", async () => {
    manager.restoreSession.mockResolvedValue(currentSession);

    const error = new Error("Network error");

    manager.logout.mockRejectedValue(error);

    const { result } = renderAuth();

    await waitFor(() => {
      expect(result.current.state.status).toBe("authenticated");
    });

    await act(async () => {
      await expect(
        result.current.logout(),
      ).rejects.toBe(error);
    });

    expect(result.current.state.status).toBe("anonymous");
  });

  it("should reject useAuth outside AuthProvider", () => {
    expect(() => {
      renderHook(() => useAuth());
    }).toThrow("useAuth must be used within AuthProvider");
  });
});