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

import { ForgotPasswordForm } from "./forgot-password-form";
import { createPasswordRecoveryService } from "../services/password-recovery.service";

import content from "../content/forgot-password-form.json";
import errors from "../content/auth-errors.json";

vi.mock("../services/password-recovery.service", () => ({
  createPasswordRecoveryService: vi.fn(),
}));

const forgotPassword = vi.fn<
  (email: string) => Promise<void>
>();

function fillEmail(email: string) {
  fireEvent.change(
    screen.getByLabelText(content.email),
    {
      target: {
        value: email,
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

describe("ForgotPasswordForm", () => {
  beforeEach(() => {
    vi.resetAllMocks();

    forgotPassword.mockResolvedValue(undefined);

    vi.mocked(createPasswordRecoveryService)
      .mockReturnValue({
        forgotPassword,
        resetPassword: vi.fn(),
      });
  });

  afterEach(cleanup);

  it("should render the email field", () => {
    render(<ForgotPasswordForm />);

    expect(
      screen.getByLabelText(content.email),
    ).toBeDefined();

    expect(
      screen.getByRole("button", {
        name: content.submit,
      }),
    ).toBeDefined();
  });

  it("should reject an empty email", async () => {
    render(<ForgotPasswordForm />);

    submitForm();

    expect(
      await screen.findByText(errors.INVALID_EMAIL),
    ).toBeDefined();

    expect(forgotPassword).not.toHaveBeenCalled();
  });

  it("should reject an invalid email", async () => {
    render(<ForgotPasswordForm />);

    fillEmail("invalid-email");
    submitForm();

    expect(
      await screen.findByText(errors.INVALID_EMAIL),
    ).toBeDefined();

    expect(forgotPassword).not.toHaveBeenCalled();
  });

  it("should submit the normalized email", async () => {
    render(<ForgotPasswordForm />);

    fillEmail("  USER@Example.COM  ");
    submitForm();

    await waitFor(() => {
      expect(forgotPassword).toHaveBeenCalledWith(
        "user@example.com",
      );
    });
  });

  it("should display a generic success message", async () => {
    render(<ForgotPasswordForm />);

    fillEmail("user@example.com");
    submitForm();

    const message = await screen.findByRole("status");

    expect(message.textContent).toBe(content.success);
  });

  it("should display a generic error when the request fails", async () => {
    forgotPassword.mockRejectedValue(
      new Error("Internal server error"),
    );

    render(<ForgotPasswordForm />);

    fillEmail("user@example.com");
    submitForm();

    expect(
      await screen.findByText(content.error),
    ).toBeDefined();

    expect(
      screen.queryByText("Internal server error"),
    ).toBeNull();
  });

  it("should disable submission while the request is pending", async () => {
    let resolveRequest!: () => void;

    forgotPassword.mockReturnValue(
      new Promise<void>((resolve) => {
        resolveRequest = resolve;
      }),
    );

    render(<ForgotPasswordForm />);

    fillEmail("user@example.com");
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

    await waitFor(() => {
      expect(button.disabled).toBe(false);
    });
  });

  it("should clear the success message when the email changes", async () => {
    render(<ForgotPasswordForm />);

    fillEmail("user@example.com");
    submitForm();

    expect(
      await screen.findByText(content.success),
    ).toBeDefined();

    fillEmail("another@example.com");

    expect(
      screen.queryByText(content.success),
    ).toBeNull();
  });
});