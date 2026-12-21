import { describe, expect, it } from "vitest";
import type { ZodType } from "zod";

import {
  loginSchema,
  registerSchema,
} from "./auth.schema";

import content from "../content/auth-errors.json";

const validLogin = {
  email: "user@example.com",
  password: "SecurePassword2026",
  rememberMe: true,
};

const validRegister = {
  firstName: "John",
  lastName: "Doe",
  email: "user@example.com",
  password: "SecurePassword2026",
  confirmPassword: "SecurePassword2026",
};

function expectValidationError(
  schema: ZodType,
  input: unknown,
  field: string,
  message: string,
) {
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

describe("loginSchema", () => {
  it("should accept valid login credentials", () => {
    expect(
      loginSchema.safeParse(validLogin).success,
    ).toBe(true);
  });

  it("should normalize the email", () => {
    const result = loginSchema.parse({
      ...validLogin,
      email: "  USER@Example.COM  ",
    });

    expect(result.email).toBe("user@example.com");
  });

  it("should reject an invalid email", () => {
    expectValidationError(
      loginSchema,
      {
        ...validLogin,
        email: "invalid-email",
      },
      "email",
      content.INVALID_EMAIL,
    );
  });

  it("should reject an empty password", () => {
    expectValidationError(
      loginSchema,
      {
        ...validLogin,
        password: "",
      },
      "password",
      content.PASSWORD_REQUIRED,
    );
  });

  it("should not enforce registration password rules", () => {
    expect(
      loginSchema.safeParse({
        ...validLogin,
        password: "short",
      }).success,
    ).toBe(true);
  });

  it("should accept an omitted rememberMe", () => {
    expect(
      loginSchema.safeParse({
        email: validLogin.email,
        password: validLogin.password,
      }).success,
    ).toBe(true);
  });

  it("should reject a non-boolean rememberMe", () => {
    expect(
      loginSchema.safeParse({
        ...validLogin,
        rememberMe: "true",
      }).success,
    ).toBe(false);
  });

  it("should preserve password whitespace", () => {
    const password = " SecurePassword2026 ";

    const result = loginSchema.parse({
      ...validLogin,
      password,
    });

    expect(result.password).toBe(password);
  });
});

describe("registerSchema", () => {
  it("should accept valid registration data", () => {
    expect(
      registerSchema.safeParse(validRegister).success,
    ).toBe(true);
  });

  it("should normalize names and email", () => {
    const result = registerSchema.parse({
      ...validRegister,
      firstName: "  John  ",
      lastName: "  Doe  ",
      email: "  USER@Example.COM  ",
    });

    expect(result.firstName).toBe("John");
    expect(result.lastName).toBe("Doe");
    expect(result.email).toBe("user@example.com");
  });

  it("should reject an invalid email", () => {
    expectValidationError(
      registerSchema,
      {
        ...validRegister,
        email: "invalid-email",
      },
      "email",
      content.INVALID_EMAIL,
    );
  });

  it("should reject an empty first name", () => {
    expectValidationError(
      registerSchema,
      {
        ...validRegister,
        firstName: "   ",
      },
      "firstName",
      content.FIRST_NAME_REQUIRED,
    );
  });

  it("should reject an empty last name", () => {
    expectValidationError(
      registerSchema,
      {
        ...validRegister,
        lastName: "",
      },
      "lastName",
      content.LAST_NAME_REQUIRED,
    );
  });

  it.each([
    ["", content.PASSWORD_REQUIRED],
    ["Abcd123", content.PASSWORD_TOO_SHORT],
    ["password1234567", content.PASSWORD_UPPERCASE_REQUIRED],
    ["PASSWORD1234567", content.PASSWORD_LOWERCASE_REQUIRED],
    ["StrongPasswordABC", content.PASSWORD_NUMBER_REQUIRED],
  ])(
    "should reject invalid passwords",
    (password, message) => {
      expectValidationError(
        registerSchema,
        {
          ...validRegister,
          password,
          confirmPassword: password,
        },
        "password",
        message,
      );
    },
  );

  it("should accept a password of exactly 8 characters", () => {
    const password = "Abcde123";

    expect(
      registerSchema.safeParse({
        ...validRegister,
        password,
        confirmPassword: password,
      }).success,
    ).toBe(true);
  });

  it("should reject an empty password confirmation", () => {
    expectValidationError(
      registerSchema,
      {
        ...validRegister,
        confirmPassword: "",
      },
      "confirmPassword",
      content.PASSWORD_REQUIRED,
    );
  });

  it("should reject passwords that do not match", () => {
    expectValidationError(
      registerSchema,
      {
        ...validRegister,
        confirmPassword: "DifferentPassword2026",
      },
      "confirmPassword",
      content.PASSWORDS_DO_NOT_MATCH,
    );
  });

  it("should preserve password whitespace", () => {
    const password = " SecurePassword2026 ";

    const result = registerSchema.parse({
      ...validRegister,
      password,
      confirmPassword: password,
    });

    expect(result.password).toBe(password);
    expect(result.confirmPassword).toBe(password);
  });
});