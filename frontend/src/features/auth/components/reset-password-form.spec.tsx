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
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import { AxiosError, AxiosHeaders } from "axios";

import { ResetPasswordForm } from "./reset-password-form";
import { createPasswordRecoveryService } from "../services/password-recovery.service";

import type { ResetPasswordInput } from "../types/auth.types";

import content from "../content/reset-password-form.json";
import errors from "../content/auth-errors.json";

vi.mock("../services/password-recovery.service", () => ({
  createPasswordRecoveryService: vi.fn(),
}));

const resetPassword = vi.fn<
  (input: ResetPasswordInput) => Promise<void>
>();

const tokenHash = "valid-recovery-token";

const password = "SecurePassword2026";

function fillPasswords(
  newPassword = password,
  confirmPassword = password,
) {
  fireEvent.change(
    screen.getByLabelText(content.password, {
      exact: true,
    }),
    {
      target: {
        value: newPassword,
      },
    },
  );

  fireEvent.change(
    screen.getByLabelText(content.confirmPassword, {
      exact: true,
    }),
    {
      target: {
        value: confirmPassword,
      },
    },
  );
}

function submitForm() {
  fireEvent.click(
    screen.getByRole("button", {
      name: content.submit,
    }),
  );
}

describe("ResetPasswordForm", () => {
  beforeEach(() => {
    vi.resetAllMocks();

    resetPassword.mockResolvedValue(undefined);

    vi.mocked(createPasswordRecoveryService)
      .mockReturnValue({
        forgotPassword: vi.fn(),
        resetPassword,
      });
  });

  afterEach(cleanup);

  it("should render the password fields", () => {
    render(
      <ResetPasswordForm tokenHash={tokenHash} />,
    );

    expect(
      screen.getByLabelText(content.password),
    ).toBeDefined();

    expect(
      screen.getByLabelText(content.confirmPassword),
    ).toBeDefined();
  });

  it.each(["", "   "])(
    "should reject an empty recovery token: %s",
    (invalidToken) => {
      render(
        <ResetPasswordForm tokenHash={invalidToken} />,
      );

      expect(
        screen.getByText(errors.INVALID_RECOVERY_TOKEN),
      ).toBeDefined();

      expect(
        screen.queryByRole("button", {
          name: content.submit,
        }),
      ).toBeNull();

      expect(resetPassword).not.toHaveBeenCalled();
    },
  );

  it("should reject empty password fields", async () => {
    render(
      <ResetPasswordForm tokenHash={tokenHash} />,
    );

    submitForm();

    expect(
      (await screen.findAllByText(
        errors.PASSWORD_REQUIRED,
      )).length,
    ).toBeGreaterThan(0);

    expect(resetPassword).not.toHaveBeenCalled();
  });

  it("should reject a password that is too short", async () => {
    render(
      <ResetPasswordForm tokenHash={tokenHash} />,
    );

    fillPasswords("Abc1", "Abc1");
    submitForm();

    expect(
      await screen.findByText(
        errors.PASSWORD_TOO_SHORT,
      ),
    ).toBeDefined();

    expect(resetPassword).not.toHaveBeenCalled();
  });

  it("should reject passwords that do not match", async () => {
    render(
      <ResetPasswordForm tokenHash={tokenHash} />,
    );

    fillPasswords(
      "SecurePassword2026",
      "AnotherPassword2026",
    );

    submitForm();

    expect(
      await screen.findByText(
        errors.PASSWORDS_DO_NOT_MATCH,
      ),
    ).toBeDefined();

    expect(resetPassword).not.toHaveBeenCalled();
  });

  it("should submit the token and matching passwords", async () => {
    render(
      <ResetPasswordForm tokenHash={tokenHash} />,
    );

    fillPasswords();
    submitForm();

    await waitFor(() => {
      expect(resetPassword).toHaveBeenCalledWith({
        tokenHash,
        password,
        confirmPassword: password,
      });
    });
  });

  it("should display a success message after resetting", async () => {
    render(
      <ResetPasswordForm tokenHash={tokenHash} />,
    );

    fillPasswords();
    submitForm();

    expect(
      await screen.findByText(content.success),
    ).toBeDefined();

    expect(
      screen.queryByRole("button", {
        name: content.submit,
      }),
    ).toBeNull();
  });

  it("should display an invalid recovery token error", async () => {
    resetPassword.mockRejectedValue(
      new AxiosError(
        "Invalid recovery token",
        undefined,
        undefined,
        undefined,
        {
          status: 400,
          statusText: "Bad Request",
          data: {
            code: "INVALID_RECOVERY_TOKEN",
          },
          headers: {},
          config: {
            headers: new AxiosHeaders(),
          },
        },
      ),
    );

    render(
      <ResetPasswordForm tokenHash={tokenHash} />,
    );

    fillPasswords();
    submitForm();

    expect(
      await screen.findByText(
        errors.INVALID_RECOVERY_TOKEN,
      ),
    ).toBeDefined();
  });

  it("should disable submission while resetting", async () => {
    let resolveRequest!: () => void;

    resetPassword.mockReturnValue(
      new Promise<void>((resolve) => {
        resolveRequest = resolve;
      }),
    );

    render(
      <ResetPasswordForm tokenHash={tokenHash} />,
    );

    fillPasswords();
    submitForm();

    const button = (
      await screen.findByRole("button", {
        name: content.submitting,
      })
    ) as HTMLButtonElement;

    expect(button.disabled).toBe(true);

    await act(async () => {
      resolveRequest();
    });

    expect(
      await screen.findByText(content.success),
    ).toBeDefined();
  });

  it("should toggle password visibility", () => {
    render(
      <ResetPasswordForm tokenHash={tokenHash} />,
    );

    const passwordInput = screen.getByLabelText(
      content.password,
    );

    const confirmPasswordInput = screen.getByLabelText(
      content.confirmPassword,
    );

    expect(
      passwordInput.getAttribute("type"),
    ).toBe("password");

    expect(
      confirmPasswordInput.getAttribute("type"),
    ).toBe("password");

    fireEvent.click(
      screen.getByRole("button", {
        name: content.showPassword,
      }),
    );

    expect(
      passwordInput.getAttribute("type"),
    ).toBe("text");

    expect(
      confirmPasswordInput.getAttribute("type"),
    ).toBe("text");

    fireEvent.click(
      screen.getByRole("button", {
        name: content.hidePassword,
      }),
    );

    expect(
      passwordInput.getAttribute("type"),
    ).toBe("password");

    expect(
      confirmPasswordInput.getAttribute("type"),
    ).toBe("password");
  });
});