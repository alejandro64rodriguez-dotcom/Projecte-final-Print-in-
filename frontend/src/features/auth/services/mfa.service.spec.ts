import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMfaService } from "./mfa.service";
import type { AuthSession } from "../types/auth.types";

describe("MFA service", () => {
  const post = vi.fn();

  let service: ReturnType<typeof createMfaService>;

  const accessToken = "test-access-token";
  const factorId = "test-factor-id";
  const challengeId = "test-challenge-id";

  const authorization = {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  };

  const csrfAuthorization = {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "X-CSRF-Protection": "1",
    },
  };

  const session: AuthSession = {
    accessToken: "new-access-token",
    expiresAt: 1800000000,
  };

  beforeEach(() => {
    vi.resetAllMocks();

    service = createMfaService({ post });
  });

  it("should enroll an MFA factor", async () => {
    const enrollment = {
      factorId,
      qrCode: "test-qr-code",
      secret: "test-secret",
      uri: "otpauth://totp/printin",
    };

    post.mockResolvedValue({ data: enrollment });

    await expect(
      service.enrollMfa(accessToken),
    ).resolves.toEqual(enrollment);

    expect(post).toHaveBeenCalledExactlyOnceWith(
      "/auth/mfa/enroll",
      undefined,
      authorization,
    );
  });

  it("should create an MFA challenge", async () => {
    const challenge = {
      id: challengeId,
      expiresAt: 1800000000,
    };

    post.mockResolvedValue({ data: challenge });

    await expect(
      service.challengeMfa(accessToken, factorId),
    ).resolves.toEqual(challenge);

    expect(post).toHaveBeenCalledExactlyOnceWith(
      "/auth/mfa/challenge",
      { factorId },
      authorization,
    );
  });

  it("should verify an MFA code with CSRF protection and return the upgraded session", async () => {
    const input = {
      factorId,
      challengeId,
      code: "012345",
    };

    post.mockResolvedValue({ data: session });

    await expect(
      service.verifyMfa(accessToken, input),
    ).resolves.toEqual(session);

    expect(post).toHaveBeenCalledExactlyOnceWith(
      "/auth/mfa/verify",
      input,
      csrfAuthorization,
    );
  });

  it("should propagate MFA verification errors", async () => {
    const error = new Error("Invalid MFA code");

    post.mockRejectedValueOnce(error);

    await expect(
      service.verifyMfa(accessToken, {
        factorId,
        challengeId,
        code: "123456",
      }),
    ).rejects.toBe(error);
  });
});