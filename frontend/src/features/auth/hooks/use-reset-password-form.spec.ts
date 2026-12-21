// @vitest-environment jsdom

import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  act,
  renderHook,
  waitFor,
} from "@testing-library/react";

import { AxiosError } from "axios";

import { useResetPasswordForm } from "./use-reset-password-form";
import { createPasswordRecoveryService } from "../services/password-recovery.service";

import type { ResetPasswordInput } from "../types/auth.types";

import errors from "../content/auth-errors.json";

vi.mock("../services/password-recovery.service", () => ({
  createPasswordRecoveryService: vi.fn(),
}));

const resetPassword = vi.fn<
  (input: ResetPasswordInput) => Promise<void>
>();

const tokenHash = "valid-recovery-token";

const password = "SecurePassword2026";

function renderResetPasswordHook(
  token = tokenHash,
) {
  return renderHook(() => {
    const hook = useResetPasswordForm(token);

    return {
      ...hook,
      errors: hook.form.formState.errors,
      isSubmitting: hook.form.formState.isSubmitting,
    };
  });
}

describe("useResetPasswordForm", () => {
  beforeEach(() => {
    vi.resetAllMocks();

    resetPassword.mockResolvedValue(undefined);

    vi.mocked(createPasswordRecoveryService)
      .mockReturnValue({
        forgotPassword: vi.fn(),
        resetPassword,
      });
  });

  it("should initialize the form correctly", () => {
    const { result } = renderResetPasswordHook();

    expect(
      result.current.form.getValues(),
    ).toEqual({
      tokenHash,
      password: "",
      confirmPassword: "",
    });

    expect(result.current.success).toBe(false);
  });

  it("should submit valid recovery credentials", async () => {
    const { result } = renderResetPasswordHook();

    act(() => {
      result.current.form.setValue(
        "password",
        password,
      );

      result.current.form.setValue(
        "confirmPassword",
        password,
      );
    });

    await act(async () => {
      await result.current.submit();
    });

    expect(resetPassword).toHaveBeenCalledWith({
      tokenHash,
      password,
      confirmPassword: password,
    });

    expect(result.current.success).toBe(true);
  });

  it("should reject passwords that do not match", async () => {
    const { result } = renderResetPasswordHook();

    act(() => {
      result.current.form.setValue(
        "password",
        password,
      );

      result.current.form.setValue(
        "confirmPassword",
        "AnotherPassword2026",
      );
    });

    await act(async () => {
      await result.current.submit();
    });

    expect(
      result.current.errors.confirmPassword?.message,
    ).toBe(errors.PASSWORDS_DO_NOT_MATCH);

    expect(resetPassword).not.toHaveBeenCalled();
  });

  it("should reject an invalid recovery token", async () => {
    const { result } = renderResetPasswordHook("");

    act(() => {
      result.current.form.setValue(
        "password",
        password,
      );

      result.current.form.setValue(
        "confirmPassword",
        password,
      );
    });

    await act(async () => {
      await result.current.submit();
    });

    expect(
      result.current.errors.tokenHash?.message,
    ).toBe(errors.INVALID_RECOVERY_TOKEN);

    expect(resetPassword).not.toHaveBeenCalled();
  });

  it("should handle server errors", async () => {
    resetPassword.mockRejectedValue(
      new AxiosError("Network error", "ERR_NETWORK"),
    );

    const { result } = renderResetPasswordHook();

    act(() => {
      result.current.form.setValue(
        "password",
        password,
      );

      result.current.form.setValue(
        "confirmPassword",
        password,
      );
    });

    await act(async () => {
      await result.current.submit();
    });

    expect(
      result.current.errors.root?.server?.message,
    ).toBe(errors.NETWORK_ERROR);

    expect(result.current.success).toBe(false);
  });

  it("should clear the passwords after a successful reset", async () => {
    const { result } = renderResetPasswordHook();

    act(() => {
      result.current.form.setValue(
        "password",
        password,
      );

      result.current.form.setValue(
        "confirmPassword",
        password,
      );
    });

    await act(async () => {
      await result.current.submit();
    });

    expect(
      result.current.form.getValues("password"),
    ).toBe("");

    expect(
      result.current.form.getValues("confirmPassword"),
    ).toBe("");
  });

  it("should track submission while the request is pending", async () => {
    let resolveRequest!: () => void;

    resetPassword.mockReturnValue(
      new Promise<void>((resolve) => {
        resolveRequest = resolve;
      }),
    );

    const { result } = renderResetPasswordHook();

    act(() => {
      result.current.form.setValue(
        "password",
        password,
      );

      result.current.form.setValue(
        "confirmPassword",
        password,
      );
    });

    await act(async () => {
      void result.current.submit();
    });

    await waitFor(() => {
      expect(result.current.isSubmitting).toBe(true);
    });

    await act(async () => {
      resolveRequest();
    });

    await waitFor(() => {
      expect(result.current.isSubmitting).toBe(false);
      expect(result.current.success).toBe(true);
    });
  });
});