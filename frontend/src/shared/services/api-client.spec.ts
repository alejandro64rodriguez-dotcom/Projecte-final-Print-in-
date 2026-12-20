import { afterEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "./api-client";

describe("API client", () => {
  const baseURL = "http://localhost:3001";

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("should configure the API base URL", () => {
    const client = createApiClient(baseURL);

    expect(client.defaults.baseURL).toBe(baseURL);
  });

  it("should use the configured environment variable", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", baseURL);

    const client = createApiClient();

    expect(client.defaults.baseURL).toBe(baseURL);
  });

  it("should configure a request timeout", () => {
    const client = createApiClient(baseURL);

    expect(client.defaults.timeout).toBe(10000);
  });

  it("should accept JSON responses", () => {
    const client = createApiClient(baseURL);

    expect(client.defaults.headers.common.Accept).toBe(
      "application/json",
    );
  });

  it("should enable cross-origin credentials", () => {
    const client = createApiClient(baseURL);

    expect(client.defaults.withCredentials).toBe(true);
  });

  it("should not configure authentication headers by default", () => {
    const client = createApiClient(baseURL);

    expect(
      client.defaults.headers.common.Authorization,
    ).toBeUndefined();

    expect(
      client.defaults.headers.common["X-CSRF-Protection"],
    ).toBeUndefined();
  });

  it("should reject a missing API URL", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");

    expect(() => createApiClient()).toThrow(
      "NEXT_PUBLIC_API_URL is required",
    );
  });

  it.each([
    "invalid-url",
    "ftp://localhost:3001",
  ])("should reject an invalid API URL: %s", (url) => {
    expect(() => createApiClient(url)).toThrow(
      "Invalid API URL",
    );
  });
});