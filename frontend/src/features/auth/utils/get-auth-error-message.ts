import axios from "axios";
import messages from "../content/auth-errors.json";

function isKnownErrorCode(
  value: unknown,
): value is keyof typeof messages {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(messages, value)
  );
}

function getResponseCode(data: unknown): unknown {
  if (typeof data !== "object" || data === null) {
    return undefined;
  }

  if ("code" in data && typeof data.code === "string") {
    return data.code;
  }

  if ("message" in data && typeof data.message === "string") {
    return data.message;
  }

  return undefined;
}

export function isEmailNotVerifiedError(
  error: unknown,
): boolean {
  if (!axios.isAxiosError<unknown>(error)) {
    return false;
  }

  if (error.response?.status !== 403) {
    return false;
  }

  return (
    getResponseCode(error.response.data) ===
    "EMAIL_NOT_VERIFIED"
  );
}

export function getAuthErrorMessage(error: unknown): string {
  if (!axios.isAxiosError<unknown>(error)) {
    return messages.UNKNOWN_ERROR;
  }

  if (
    error.code === "ECONNABORTED" ||
    error.code === "ETIMEDOUT"
  ) {
    return messages.TIMEOUT_ERROR;
  }

  if (error.code === "ERR_CANCELED") {
    return messages.UNKNOWN_ERROR;
  }

  if (!error.response) {
    return messages.NETWORK_ERROR;
  }

  const { status, data } = error.response;

  if (status >= 500) {
    return messages.SERVER_ERROR;
  }

  const code = getResponseCode(data);

  if (isKnownErrorCode(code)) {
    return messages[code];
  }

  switch (status) {
    case 400:
      return messages.VALIDATION_ERROR;

    case 401:
      return messages.UNAUTHORIZED;

    case 403:
      return messages.FORBIDDEN;

    case 429:
      return messages.RATE_LIMIT_ERROR;

    default:
      return messages.UNKNOWN_ERROR;
  }
}