import { describe, expect, it } from "vitest";
import type { ZodType } from "zod";

import {
  verifyEmailSchema,
  resendVerificationEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  challengeMfaSchema,
  verifyMfaSchema,
} from "./auth-actions.schema";

import content from "../content/auth-errors.json";

const factorId = "550e8400-e29b-41d4-a716-446655440000";
const challengeId = "550e8400-e29b-41d4-a716-446655440001";

const validReset = {
  tokenHash: "recovery-token",
  password: "SecurePassword2026",
  confirmPassword: "SecurePassword2026",
};

const validMfa = {
  factorId,
  challengeId,
  code: "012345",
};

function expectValidationError(schema:ZodType, input:unknown, field:string, message:string){
  const result = schema.safeParse(input);

  expect(result.success).toBe(false);

  if (result.success) {
    throw new Error("Expected validation to fail");
  }

  expect(result.error.issues).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        path: [field],
        message,
      }),
    ]),
  );
}

describe("verifyEmailSchema", () => {
  it("should accept a verification token", () => {
    expect(
      verifyEmailSchema.safeParse({
        tokenHash: "verification-token",
      }).success,
    ).toBe(true);
  });

  it.each(["", "   "])("should reject an empty verification token", (tokenHash) => {
    expectValidationError(
      verifyEmailSchema,
      { tokenHash },
      "tokenHash",
      content.INVALID_VERIFICATION_TOKEN,
    );
  });
});

describe("resendVerificationEmailSchema", () => {
  it("should accept and normalize a valid email", () => {
    const result = resendVerificationEmailSchema.parse({
      email: "  USER@Example.COM  ",
    });

    expect(result.email).toBe("user@example.com");
  });

  it("should reject an invalid email", () => {
    expectValidationError(
      resendVerificationEmailSchema,
      { email: "invalid-email" },
      "email",
      content.INVALID_EMAIL,
    );
  });
});

describe("forgotPasswordSchema", () => {
  it("should accept a valid email", () => {
    expect(
      forgotPasswordSchema.safeParse({
        email: "user@example.com",
      }).success,
    ).toBe(true);
  });

  it("should reject an invalid email", () => {
    expectValidationError(
      forgotPasswordSchema,
      { email: "invalid-email" },
      "email",
      content.INVALID_EMAIL,
    );
  });
});

describe("resetPasswordSchema", () => {
  it("should accept valid reset data", () => {
    expect(resetPasswordSchema.safeParse(validReset).success).toBe(true);
  });

  it("should accept a password with exactly 8 characters", () => {
    const password = "Abcde123";

    expect(
      resetPasswordSchema.safeParse({
        ...validReset,
        password,
        confirmPassword: password,
      }).success,
    ).toBe(true);
  });

  it("should reject an empty recovery token", () => {
    expectValidationError(
      resetPasswordSchema,
      {
        ...validReset,
        tokenHash: "",
      },
      "tokenHash",
      content.INVALID_RECOVERY_TOKEN,
    );
  });

  it.each([
    ["Abcd123", content.PASSWORD_TOO_SHORT],
    ["password1234567", content.PASSWORD_UPPERCASE_REQUIRED],
    ["PASSWORD1234567", content.PASSWORD_LOWERCASE_REQUIRED],
    ["StrongPasswordABC", content.PASSWORD_NUMBER_REQUIRED],
  ])("should enforce the password policy", (password, message) => {
    expectValidationError(
      resetPasswordSchema,
      {
        ...validReset,
        password,
        confirmPassword: password,
      },
      "password",
      message,
    );
  });

  it("should reject an empty password confirmation", () => {
    expectValidationError(
      resetPasswordSchema,
      {
        ...validReset,
        confirmPassword: "",
      },
      "confirmPassword",
      content.PASSWORD_REQUIRED,
    );
  });

  it("should reject passwords that do not match", () => {
    expectValidationError(
      resetPasswordSchema,
      {
        ...validReset,
        confirmPassword: "DifferentPassword2026",
      },
      "confirmPassword",
      content.PASSWORDS_DO_NOT_MATCH,
    );
  });

  it("should preserve the original password", () => {
    const password = " SecurePassword2026 ";

    const result = resetPasswordSchema.parse({
      ...validReset,
      password,
      confirmPassword: password,
    });

    expect(result.password).toBe(password);
    expect(result.confirmPassword).toBe(password);
  });
});

describe("challengeMfaSchema", () => {
  it("should accept a valid factor ID", () => {
    expect(
      challengeMfaSchema.safeParse({
        factorId,
      }).success,
    ).toBe(true);
  });

  it("should reject an invalid factor ID", () => {
    expectValidationError(
      challengeMfaSchema,
      { factorId: "invalid-id" },
      "factorId",
      content.INVALID_MFA_FACTOR_ID,
    );
  });
});

describe("verifyMfaSchema", () => {
  it("should accept valid MFA verification data", () => {
    expect(verifyMfaSchema.safeParse(validMfa).success).toBe(true);
  });

  it("should preserve leading zeros in the MFA code", () => {
    const result = verifyMfaSchema.parse(validMfa);

    expect(result.code).toBe("012345");
  });

  it("should reject an invalid factor ID", () => {
    expectValidationError(
      verifyMfaSchema,
      {
        ...validMfa,
        factorId: "invalid-id",
      },
      "factorId",
      content.INVALID_MFA_FACTOR_ID,
    );
  });

  it("should reject an invalid challenge ID", () => {
    expectValidationError(
      verifyMfaSchema,
      {
        ...validMfa,
        challengeId: "invalid-id",
      },
      "challengeId",
      content.INVALID_MFA_CHALLENGE_ID,
    );
  });

  it.each([
    "",
    "12345",
    "1234567",
    "ABC123",
    "12 345",
    123456,
  ])("should reject an invalid MFA code", (code) => {
    expectValidationError(
      verifyMfaSchema,
      {
        ...validMfa,
        code,
      },
      "code",
      content.INVALID_MFA_CODE,
    );
  });
});