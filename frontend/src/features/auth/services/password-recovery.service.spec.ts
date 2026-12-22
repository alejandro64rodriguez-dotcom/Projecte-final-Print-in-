import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPasswordRecoveryService } from "./password-recovery.service";

describe("Password recovery service", () => {
  const post = vi.fn();

  let service: ReturnType<typeof createPasswordRecoveryService>;

  const email = "user@example.com";
  const password = "SecurePassword2026";

  beforeEach(() => {
    vi.resetAllMocks();
    post.mockResolvedValue({ data: undefined });

    service = createPasswordRecoveryService({ post });
  });

  it("should request password recovery", async () => {
    await service.forgotPassword(email);

    expect(post).toHaveBeenCalledExactlyOnceWith(
      "/auth/forgot-password",
      { email },
    );
  });

  it("should reset the password", async () => {
    const input = {
      tokenHash: "recovery-token",
      password,
      confirmPassword: password,
    };

    await service.resetPassword(input);

    expect(post).toHaveBeenCalledExactlyOnceWith(
      "/auth/reset-password",
      input,
    );
  });
});