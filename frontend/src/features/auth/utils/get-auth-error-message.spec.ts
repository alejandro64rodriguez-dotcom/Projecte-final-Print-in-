import { describe, expect, it } from "vitest";
import { AxiosError, AxiosHeaders } from "axios";

import {
  getAuthErrorMessage,
  isEmailNotVerifiedError,
} from "./get-auth-error-message";

import messages from "../content/auth-errors.json";

function createHttpError(
  status: number,
  data: unknown,
): AxiosError {
  return new AxiosError(
    "Internal Axios error",
    undefined,
    undefined,
    undefined,
    {
      status,
      data,
      statusText: "",
      headers: {},
      config: {
        headers: new AxiosHeaders(),
      },
    },
  );
}

describe("getAuthErrorMessage", () => {
  it.each([
    [401, "INVALID_CREDENTIALS"],
    [403, "EMAIL_NOT_VERIFIED"],
    [400, "PASSWORD_TOO_SHORT"],
    [429, "ACCOUNT_LOCKED"],
    [401, "SESSION_EXPIRED"],
    [403, "MFA_REQUIRED"],
  ] as const)(
    "should translate HTTP %s with code %s",
    (status, code) => {
      const error = createHttpError(status, {
        statusCode: status,
        code,
      });

      expect(getAuthErrorMessage(error)).toBe(messages[code]);
    },
  );

  it.each([
    [401, "INVALID_ACCESS_TOKEN"],
    [403, "INSUFFICIENT_PERMISSIONS"],
  ] as const)(
    "should translate exceptions returned by guards",
    (status, message) => {
      const error = createHttpError(status, {
        statusCode: status,
        message,
      });

      expect(getAuthErrorMessage(error)).toBe(messages[message]);
    },
  );

  it("should handle validation errors from NestJS", () => {
    const error = createHttpError(400, {
      statusCode: 400,
      message: [
        "email must be an email",
        "password should not be empty",
      ],
    });

    expect(getAuthErrorMessage(error)).toBe(
      messages.VALIDATION_ERROR,
    );
  });

  it("should handle unknown rate limit errors", () => {
    const error = createHttpError(429, {
      code: "UNEXPECTED_CODE",
    });

    expect(getAuthErrorMessage(error)).toBe(
      messages.RATE_LIMIT_ERROR,
    );
  });

  it("should handle server errors without exposing internal details", () => {
    const error = createHttpError(500, {
      message: "Sensitive database information",
    });

    expect(getAuthErrorMessage(error)).toBe(
      messages.SERVER_ERROR,
    );
  });

  it("should handle network failures", () => {
    const error = new AxiosError(
      "Network Error",
      "ERR_NETWORK",
    );

    expect(getAuthErrorMessage(error)).toBe(
      messages.NETWORK_ERROR,
    );
  });

  it.each([
    "ECONNABORTED",
    "ETIMEDOUT",
  ])("should handle timeout errors: %s", (code) => {
    const error = new AxiosError("Timeout", code);

    expect(getAuthErrorMessage(error)).toBe(
      messages.TIMEOUT_ERROR,
    );
  });

  it("should not expose unknown backend messages", () => {
    const error = createHttpError(418, {
      message: "Sensitive internal information",
    });

    expect(getAuthErrorMessage(error)).toBe(
      messages.UNKNOWN_ERROR,
    );
  });

  it("should reject inherited object properties as error codes", () => {
    const error = createHttpError(400, {
      code: "constructor",
    });

    expect(getAuthErrorMessage(error)).toBe(
      messages.VALIDATION_ERROR,
    );
  });

  it("should handle unexpected errors", () => {
    const error = new Error("Unexpected internal error");

    expect(getAuthErrorMessage(error)).toBe(
      messages.UNKNOWN_ERROR,
    );
  });
});

describe("isEmailNotVerifiedError", () => {
  it("should identify an email not verified error", () => {
    const error = createHttpError(403, {
      code: "EMAIL_NOT_VERIFIED",
    });

    expect(isEmailNotVerifiedError(error)).toBe(true);
  });

  it("should identify the error returned as a message", () => {
    const error = createHttpError(403, {
      message: "EMAIL_NOT_VERIFIED",
    });

    expect(isEmailNotVerifiedError(error)).toBe(true);
  });

  it("should reject other authentication errors", () => {
    const error = createHttpError(403, {
      code: "MFA_REQUIRED",
    });

    expect(isEmailNotVerifiedError(error)).toBe(false);
  });

  it.each([400, 401, 500])(
    "should reject an incorrect HTTP status: %s",
    (status) => {
      const error = createHttpError(status, {
        code: "EMAIL_NOT_VERIFIED",
      });

      expect(isEmailNotVerifiedError(error)).toBe(false);
    },
  );

  it("should reject errors without a response code", () => {
    const error = createHttpError(403, {});

    expect(isEmailNotVerifiedError(error)).toBe(false);
  });

  it("should reject network errors", () => {
    const error = new AxiosError(
      "Network Error",
      "ERR_NETWORK",
    );

    expect(isEmailNotVerifiedError(error)).toBe(false);
  });

  it("should reject non-Axios errors", () => {
    const error = new Error("EMAIL_NOT_VERIFIED");

    expect(isEmailNotVerifiedError(error)).toBe(false);
  });

  it("should reject null response data", () => {
    const error = createHttpError(403, null);

    expect(isEmailNotVerifiedError(error)).toBe(false);
  });
});