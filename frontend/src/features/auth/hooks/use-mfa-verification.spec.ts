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

import { useAuth } from "./use-auth";
import { useMfaVerification } from "./use-mfa-verification";

import type { AuthContextValue } from "../context/auth.context";

import errors from "../content/auth-errors.json";

vi.mock("./use-auth", () => ({
  useAuth: vi.fn(),
}));

const challengeMfa =
  vi.fn<AuthContextValue["challengeMfa"]>();

const verifyMfa =
  vi.fn<AuthContextValue["verifyMfa"]>();

const factorId =
  "550e8400-e29b-41d4-a716-446655440000";

const challengeId =
  "550e8400-e29b-41d4-a716-446655440001";

function renderVerificationHook() {
  return renderHook(() => {
    const hook = useMfaVerification(factorId);

    return {
      ...hook,
      errors: hook.form.formState.errors,
    };
  });
}

describe("useMfaVerification", () => {
  beforeEach(() => {
    vi.resetAllMocks();

    challengeMfa.mockResolvedValue({
      id: challengeId,
      expiresAt: Math.floor(Date.now() / 1000) + 60,
    });

    verifyMfa.mockResolvedValue(undefined);

    vi.mocked(useAuth).mockReturnValue({
      state: { status: "anonymous" },
      login: vi.fn(),
      logout: vi.fn(),
      restoreSession: vi.fn(),
      getAccessToken: vi.fn(),
      enrollMfa: vi.fn(),
      challengeMfa,
      verifyMfa,
    });
  });

  afterEach(cleanup);

  it("should create a challenge and verify a valid MFA code", async () => {
    const { result } = renderVerificationHook();

    act(() => {
      result.current.form.setValue("code", "012345");
    });

    await act(async () => {
      await result.current.submit();
    });

    expect(challengeMfa).toHaveBeenCalledWith(
      factorId,
    );

    expect(verifyMfa).toHaveBeenCalledWith({
      factorId,
      challengeId,
      code: "012345",
    });

    expect(result.current.success).toBe(true);
  });

  it("should reject invalid codes before calling the backend", async () => {
    const { result } = renderVerificationHook();

    act(() => {
      result.current.form.setValue("code", "123");
    });

    await act(async () => {
      await result.current.submit();
    });

    expect(
      result.current.errors.code?.message,
    ).toBe(errors.INVALID_MFA_CODE);

    expect(challengeMfa).not.toHaveBeenCalled();
    expect(verifyMfa).not.toHaveBeenCalled();
  });

  it("should not verify MFA when the challenge fails", async () => {
    challengeMfa.mockRejectedValue(
      new AxiosError("Network error", "ERR_NETWORK"),
    );

    const { result } = renderVerificationHook();

    act(() => {
      result.current.form.setValue("code", "123456");
    });

    await act(async () => {
      await result.current.submit();
    });

    expect(verifyMfa).not.toHaveBeenCalled();

    expect(
      result.current.errors.root?.server?.message,
    ).toBe(errors.NETWORK_ERROR);

    expect(result.current.success).toBe(false);
  });

  it("should allow retrying verification with a new challenge", async () => {
    verifyMfa.mockRejectedValueOnce(
      new AxiosError("Network error", "ERR_NETWORK"),
    );

    const { result } = renderVerificationHook();

    act(() => {
      result.current.form.setValue("code", "123456");
    });

    await act(async () => {
      await result.current.submit();
    });

    expect(result.current.success).toBe(false);

    expect(
      result.current.errors.root?.server?.message,
    ).toBe(errors.NETWORK_ERROR);

    act(() => {
      result.current.form.setValue("code", "654321");
    });

    const newChallengeId =
      "550e8400-e29b-41d4-a716-446655440002";

    challengeMfa.mockResolvedValueOnce({
      id: newChallengeId,
      expiresAt: Math.floor(Date.now() / 1000) + 60,
    });

    await act(async () => {
      await result.current.submit();
    });

    expect(challengeMfa).toHaveBeenCalledTimes(2);

    expect(verifyMfa).toHaveBeenLastCalledWith({
      factorId,
      challengeId: newChallengeId,
      code: "654321",
    });

    expect(result.current.success).toBe(true);
  });
});