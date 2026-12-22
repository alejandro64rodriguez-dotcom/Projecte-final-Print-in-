import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSessionService } from "./session.service";

import type {
  AuthSession,
  LoginResponse,
  CurrentSessionResponse,
} from "../types/auth.types";

describe("Session service", () => {
  const post = vi.fn();
  const get = vi.fn();

  let service: ReturnType<typeof createSessionService>;

  const email = "user@example.com";
  const password = "SecurePassword2026";
  const accessToken = "test-access-token";

  const csrfConfig = {
    headers: {
      "X-CSRF-Protection": "1",
    },
  };

  const session: AuthSession = {
    accessToken,
    expiresAt: 1800000000,
  };

  const loginResponse: LoginResponse = {
    user: {
      id: "user-id",
      email,
      firstName: "John",
      lastName: "Doe",
      role: "user",
      emailVerified: true,
    },
    session,
    mfaRequirement: "none",
  };

  const currentSessionResponse: CurrentSessionResponse = {
    user: loginResponse.user,
    mfaRequirement: "none",
    mfaFactors: [],
  };

  beforeEach(() => {
    vi.resetAllMocks();

    post.mockResolvedValue({ data: undefined });
    get.mockResolvedValue({ data: undefined });

    service = createSessionService({ post, get });
  });

  describe("login", () => {
    it("should authenticate a user and return the login response", async () => {
      const input = { email, password };

      post.mockResolvedValue({
        data: loginResponse,
      });

      await expect(
        service.login(input),
      ).resolves.toEqual(loginResponse);

      expect(post).toHaveBeenCalledExactlyOnceWith(
        "/auth/login",
        input,
        csrfConfig,
      );
    });

    it.each([true, false])(
      "should forward rememberMe with value %s",
      async (rememberMe) => {
        const input = {
          email,
          password,
          rememberMe,
        };

        post.mockResolvedValue({
          data: loginResponse,
        });

        await service.login(input);

        expect(post).toHaveBeenCalledExactlyOnceWith(
          "/auth/login",
          input,
          csrfConfig,
        );
      },
    );

    it("should propagate backend authentication errors", async () => {
      const error = new Error("Authentication failed");

      post.mockRejectedValueOnce(error);

      await expect(
        service.login({ email, password }),
      ).rejects.toBe(error);
    });
  });

  describe("refreshSession", () => {
    it("should refresh the session without sending a refresh token", async () => {
      post.mockResolvedValue({
        data: session,
      });

      await expect(
        service.refreshSession(),
      ).resolves.toEqual(session);

      expect(post).toHaveBeenCalledExactlyOnceWith(
        "/auth/refresh",
        undefined,
        csrfConfig,
      );
    });

    it("should propagate refresh errors", async () => {
      const error = new Error("Session expired");

      post.mockRejectedValueOnce(error);

      await expect(
        service.refreshSession(),
      ).rejects.toBe(error);
    });
  });

  describe("logout", () => {
    it("should log out without sending an access token", async () => {
      await service.logout();

      expect(post).toHaveBeenCalledExactlyOnceWith(
        "/auth/logout",
        undefined,
        csrfConfig,
      );
    });

    it("should propagate logout errors", async () => {
      const error = new Error("Logout failed");

      post.mockRejectedValueOnce(error);

      await expect(
        service.logout(),
      ).rejects.toBe(error);
    });
  });

  describe("getCurrentSession", () => {
    it("should retrieve the current authentication state", async () => {
      get.mockResolvedValue({
        data: currentSessionResponse,
      });

      await expect(
        service.getCurrentSession(accessToken),
      ).resolves.toEqual(currentSessionResponse);

      expect(get).toHaveBeenCalledExactlyOnceWith(
        "/auth/me",
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      );
    });

    it("should preserve the MFA verification requirement", async () => {
      const response: CurrentSessionResponse = {
        user: loginResponse.user,
        mfaRequirement: "verification_required",
        mfaFactors: [
          {
            id: "factor-id",
            type: "totp",
            status: "verified",
            friendlyName: "Printin",
          },
        ],
      };

      get.mockResolvedValue({
        data: response,
      });

      await expect(
        service.getCurrentSession(accessToken),
      ).resolves.toEqual(response);
    });

    it("should propagate current session errors", async () => {
      const error = new Error("Invalid access token");

      get.mockRejectedValueOnce(error);

      await expect(
        service.getCurrentSession(accessToken),
      ).rejects.toBe(error);
    });
  });
});