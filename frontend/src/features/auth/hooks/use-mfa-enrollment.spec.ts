// @vitest-environment jsdom

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  act,
  cleanup,
  renderHook,
} from "@testing-library/react";

import { AxiosError } from "axios";

import { useMfaEnrollment } from "./use-mfa-enrollment";
import { useAuth } from "./use-auth";

import type { AuthContextValue } from "../context/auth.context";
import type { MfaEnrollment } from "../types/auth.types";

import errors from "../content/auth-errors.json";

vi.mock("./use-auth", () => ({
  useAuth: vi.fn(),
}));

const enrollMfa = vi.fn<AuthContextValue["enrollMfa"]>();

const enrollment: MfaEnrollment = {
  factorId: "550e8400-e29b-41d4-a716-446655440000",
  qrCode: "<svg>test-qr-code</svg>",
  secret: "test-secret",
  uri: "otpauth://totp/test",
};

describe("useMfaEnrollment", () => {
  beforeEach(() => {
    vi.resetAllMocks();

    enrollMfa.mockResolvedValue(enrollment);

    vi.mocked(useAuth).mockReturnValue({
      state: { status: "anonymous" },
      login: vi.fn(),
      logout: vi.fn(),
      restoreSession: vi.fn(),
      getAccessToken: vi.fn(),
      enrollMfa,
      challengeMfa: vi.fn(),
      verifyMfa: vi.fn(),
    });
  });

  afterEach(cleanup);

  it("should start in the idle state", () => {
    const { result } = renderHook(() =>
      useMfaEnrollment(),
    );

    expect(result.current.state).toEqual({
      status: "idle",
    });

    expect(enrollMfa).not.toHaveBeenCalled();
  });

  it("should request MFA enrollment", async () => {
    const { result } = renderHook(() =>
      useMfaEnrollment(),
    );

    await act(async () => {
      await result.current.startEnrollment();
    });

    expect(enrollMfa).toHaveBeenCalledTimes(1);

    expect(result.current.state).toEqual({
      status: "ready",
      enrollment,
    });
  });

  it("should track a pending enrollment", async () => {
    let resolveEnrollment!: (
      value: MfaEnrollment,
    ) => void;

    enrollMfa.mockReturnValue(
      new Promise<MfaEnrollment>((resolve) => {
        resolveEnrollment = resolve;
      }),
    );

    const { result } = renderHook(() =>
      useMfaEnrollment(),
    );

    await act(async () => {
      void result.current.startEnrollment();
    });

    expect(result.current.state).toEqual({
      status: "enrolling",
    });

    await act(async () => {
      resolveEnrollment(enrollment);
    });

    expect(result.current.state).toEqual({
      status: "ready",
      enrollment,
    });
  });

  it("should handle enrollment errors", async () => {
    enrollMfa.mockRejectedValue(
      new AxiosError("Network error", "ERR_NETWORK"),
    );

    const { result } = renderHook(() =>
      useMfaEnrollment(),
    );

    await act(async () => {
      await result.current.startEnrollment();
    });

    expect(result.current.state).toEqual({
      status: "error",
      message: errors.NETWORK_ERROR,
    });
  });

  it("should allow retrying after an error", async () => {
    enrollMfa.mockRejectedValueOnce(
      new Error("Enrollment failed"),
    );

    const { result } = renderHook(() =>
      useMfaEnrollment(),
    );

    await act(async () => {
      await result.current.startEnrollment();
    });

    expect(result.current.state.status).toBe("error");

    await act(async () => {
      await result.current.startEnrollment();
    });

    expect(result.current.state).toEqual({
      status: "ready",
      enrollment,
    });

    expect(enrollMfa).toHaveBeenCalledTimes(2);
  });

  it("should prevent concurrent enrollment requests", async () => {
    const { result } = renderHook(() =>
      useMfaEnrollment(),
    );

    await act(async () => {
      await Promise.all([
        result.current.startEnrollment(),
        result.current.startEnrollment(),
      ]);
    });

    expect(enrollMfa).toHaveBeenCalledTimes(1);
  });

  it("should prevent creating another factor after enrollment", async () => {
    const { result } = renderHook(() =>
      useMfaEnrollment(),
    );

    await act(async () => {
      await result.current.startEnrollment();
    });

    await act(async () => {
      await result.current.startEnrollment();
    });

    expect(enrollMfa).toHaveBeenCalledTimes(1);
  });
});