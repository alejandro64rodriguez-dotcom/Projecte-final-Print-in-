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

import { LoginForm } from "./login-form";
import { useAuth } from "../hooks/use-auth";
import { createRegistrationService } from "../services/registration.service";

import type { AuthContextValue } from "../context/auth.context";

import content from "../content/login-form.json";
import errors from "../content/auth-errors.json";
import resendContent from "../content/resend-verification.json";

vi.mock("../hooks/use-auth", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../services/registration.service", () => ({
  createRegistrationService: vi.fn(),
}));

const login = vi.fn<AuthContextValue["login"]>();

const resendVerificationEmail = vi.fn<
  (email: string) => Promise<void>
>();

function createEmailNotVerifiedError() {
  return new AxiosError(
    "Email not verified",
    undefined,
    undefined,
    undefined,
    {
      status: 403,
      statusText: "Forbidden",
      data: {
        code: "EMAIL_NOT_VERIFIED",
      },
      headers: {},
      config: {
        headers: new AxiosHeaders(),
      },
    },
  );
}

function fillCredentials() {
  fireEvent.change(
    screen.getByLabelText(content.email),
    {
      target: {
        value: "USER@Example.COM",
      },
    },
  );

  fireEvent.change(
    screen.getByLabelText(content.password, {
      exact: true,
    }),
    {
      target: {
        value: "SecurePassword2026",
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

async function submitUnverifiedCredentials() {
  login.mockRejectedValue(
    createEmailNotVerifiedError(),
  );

  render(<LoginForm />);

  fillCredentials();
  submitForm();

  return screen.findByRole("button", {
    name: resendContent.submit,
  });
}

describe("LoginForm", () => {
  beforeEach(() => {
    vi.resetAllMocks();

    login.mockResolvedValue(undefined);

    resendVerificationEmail.mockResolvedValue(
      undefined,
    );

    vi.mocked(createRegistrationService)
      .mockReturnValue({
        register: vi.fn(),
        verifyEmail: vi.fn(),
        resendVerificationEmail,
      });

    vi.mocked(useAuth).mockReturnValue({
      state: { status: "anonymous" },
      login,
      logout: vi.fn(),
      restoreSession: vi.fn(),
      getAccessToken: vi.fn(),
      enrollMfa: vi.fn(),
      challengeMfa: vi.fn(),
      verifyMfa: vi.fn(),
    });
  });

  afterEach(cleanup);

  it("should render the login fields", () => {
    render(<LoginForm />);

    expect(
      screen.getByLabelText(content.email),
    ).toBeDefined();

    expect(
      screen.getByLabelText(content.password),
    ).toBeDefined();

    expect(
      screen.getByLabelText(content.rememberMe),
    ).toBeDefined();
  });

  it("should display validation errors for empty fields", async () => {
    render(<LoginForm />);

    submitForm();

    expect(
      await screen.findByText(errors.INVALID_EMAIL),
    ).toBeDefined();

    expect(
      await screen.findByText(errors.PASSWORD_REQUIRED),
    ).toBeDefined();

    expect(login).not.toHaveBeenCalled();
  });

  it("should reject an invalid email", async () => {
    render(<LoginForm />);

    fillCredentials();

    fireEvent.change(
      screen.getByLabelText(content.email),
      {
        target: {
          value: "invalid-email",
        },
      },
    );

    submitForm();

    expect(
      await screen.findByText(errors.INVALID_EMAIL),
    ).toBeDefined();

    expect(login).not.toHaveBeenCalled();
  });

  it("should submit normalized credentials", async () => {
    render(<LoginForm />);

    fillCredentials();
    submitForm();

    await waitFor(() => {
      expect(login).toHaveBeenCalledWith({
        email: "user@example.com",
        password: "SecurePassword2026",
        rememberMe: false,
      });
    });
  });

  it("should include the rememberMe option", async () => {
    render(<LoginForm />);

    fillCredentials();

    fireEvent.click(
      screen.getByLabelText(content.rememberMe),
    );

    submitForm();

    await waitFor(() => {
      expect(login).toHaveBeenCalledWith({
        email: "user@example.com",
        password: "SecurePassword2026",
        rememberMe: true,
      });
    });
  });

  it("should hide the password by default", () => {
    render(<LoginForm />);

    const passwordInput = screen.getByLabelText(
      content.password,
    );

    expect(
      passwordInput.getAttribute("type"),
    ).toBe("password");
  });

  it("should toggle password visibility", () => {
    render(<LoginForm />);

    const passwordInput = screen.getByLabelText(
      content.password,
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: content.showPassword,
      }),
    );

    expect(
      passwordInput.getAttribute("type"),
    ).toBe("text");

    fireEvent.click(
      screen.getByRole("button", {
        name: content.hidePassword,
      }),
    );

    expect(
      passwordInput.getAttribute("type"),
    ).toBe("password");
  });

  it("should display an authentication error", async () => {
    login.mockRejectedValue(
      new AxiosError("Network error", "ERR_NETWORK"),
    );

    render(<LoginForm />);

    fillCredentials();
    submitForm();

    expect(
      await screen.findByText(errors.NETWORK_ERROR),
    ).toBeDefined();
  });

  it("should disable submission while login is pending", async () => {
    let resolveLogin!: () => void;

    login.mockReturnValue(
      new Promise<void>((resolve) => {
        resolveLogin = resolve;
      }),
    );

    render(<LoginForm />);

    fillCredentials();
    submitForm();

    const button = (
      await screen.findByRole("button", {
        name: content.submitting,
      })
    ) as HTMLButtonElement;

    expect(button.disabled).toBe(true);

    await act(async () => {
      resolveLogin();
    });

    await waitFor(() => {
      expect(button.disabled).toBe(false);
    });
  });

  it("should not display the resend button initially", () => {
    render(<LoginForm />);

    expect(
      screen.queryByRole("button", {
        name: resendContent.submit,
      }),
    ).toBeNull();
  });

  it("should display the resend button when email is not verified", async () => {
    const button = await submitUnverifiedCredentials();

    expect(button).toBeDefined();

    expect(
      screen.getByText(errors.EMAIL_NOT_VERIFIED),
    ).toBeDefined();
  });

  it("should resend verification using the normalized email", async () => {
    const button = await submitUnverifiedCredentials();

    fireEvent.click(button);

    await waitFor(() => {
      expect(resendVerificationEmail)
        .toHaveBeenCalledWith("user@example.com");
    });

    expect(
      await screen.findByText(resendContent.success),
    ).toBeDefined();

    expect(login).toHaveBeenCalledTimes(1);
  });

  it("should disable resend while the request is pending", async () => {
    let resolveResend!: () => void;

    resendVerificationEmail.mockReturnValue(
      new Promise<void>((resolve) => {
        resolveResend = resolve;
      }),
    );

    const button = await submitUnverifiedCredentials();

    fireEvent.click(button);

    const pendingButton = (
      await screen.findByRole("button", {
        name: resendContent.submitting,
      })
    ) as HTMLButtonElement;

    expect(pendingButton.disabled).toBe(true);

    await act(async () => {
      resolveResend();
    });

    expect(
      await screen.findByText(resendContent.success),
    ).toBeDefined();
  });

  it("should display an error when resending fails", async () => {
    resendVerificationEmail.mockRejectedValue(
      new AxiosError("Network error", "ERR_NETWORK"),
    );

    const button = await submitUnverifiedCredentials();

    fireEvent.click(button);

    expect(
      await screen.findByText(resendContent.error),
    ).toBeDefined();
  });

  it("should hide the resend button when the email changes", async () => {
    await submitUnverifiedCredentials();

    fireEvent.change(
      screen.getByLabelText(content.email),
      {
        target: {
          value: "another@example.com",
        },
      },
    );

    expect(
      screen.queryByRole("button", {
        name: resendContent.submit,
      }),
    ).toBeNull();
  });
});