import { beforeEach, describe, expect, it, vi } from "vitest";
import { createRegistrationService } from "./registration.service";

describe("Registration service", () => {
  const post = vi.fn();

  let service: ReturnType<typeof createRegistrationService>;

  const email = "user@example.com";
  const password = "SecurePassword2026";

  beforeEach(() => {
    vi.resetAllMocks();
    post.mockResolvedValue({ data: undefined });

    service = createRegistrationService({ post });
  });

  it("should register a user", async () => {
    const input = {
      firstName: "John",
      lastName: "Doe",
      email,
      password,
      confirmPassword: password,
    };

    await service.register(input);

    expect(post).toHaveBeenCalledExactlyOnceWith(
      "/auth/register",
      input,
    );
  });

  it("should verify an email", async () => {
    await service.verifyEmail("verification-token");

    expect(post).toHaveBeenCalledExactlyOnceWith(
      "/auth/verify-email",
      { tokenHash: "verification-token" },
    );
  });

  it("should resend the verification email", async () => {
    await service.resendVerificationEmail(email);

    expect(post).toHaveBeenCalledExactlyOnceWith(
      "/auth/resend-verification",
      { email },
    );
  });
});