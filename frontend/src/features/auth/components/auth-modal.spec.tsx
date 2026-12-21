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
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import { AuthModal } from "./auth-modal";
import { useAuth } from "../hooks/use-auth";

import type { AuthState } from "../context/auth.context";
import type { CurrentSessionResponse } from "../types/auth.types";

import content from "../content/auth-modal.json";
import forgotContent from "../content/forgot-password-form.json";

vi.mock("../hooks/use-auth", () => ({
  useAuth: vi.fn(),
}));

vi.mock("./login-form", () => ({
  LoginForm: () => <div>Login form</div>,
}));

vi.mock("./register-form", () => ({
  RegisterForm: () => <div>Register form</div>,
}));

vi.mock("./forgot-password-form", () => ({
  ForgotPasswordForm: () => (
    <div>Forgot password form</div>
  ),
}));

const currentSession: CurrentSessionResponse = {
  user: {
    id: "user-id",
    email: "user@example.com",
    firstName: "John",
    lastName: "Doe",
    role: "user",
    emailVerified: true,
  },
  mfaRequirement: "none",
  mfaFactors: [],
};

function mockAuthState(state: AuthState) {
  vi.mocked(useAuth).mockReturnValue({
    state,
    login: vi.fn(),
    logout: vi.fn(),
    restoreSession: vi.fn(),
    getAccessToken: vi.fn(),
    enrollMfa: vi.fn(),
    challengeMfa: vi.fn(),
    verifyMfa: vi.fn(),
  });
}

function openModal() {
  fireEvent.click(
    screen.getByRole("button", {
      name: content.trigger,
    }),
  );
}

function openForgotPassword() {
  fireEvent.click(
    screen.getByRole("button", {
      name: forgotContent.link,
    }),
  );
}

describe("AuthModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockAuthState({ status: "anonymous" });
  });

  afterEach(cleanup);

  it("should start with the modal closed", () => {
    render(<AuthModal />);

    expect(
      screen.queryByRole("dialog"),
    ).toBeNull();
  });

  it("should open the login form", async () => {
    render(<AuthModal />);

    openModal();

    expect(
      await screen.findByRole("dialog", {
        name: content.loginTitle,
      }),
    ).toBeDefined();

    expect(
      screen.getByText("Login form"),
    ).toBeDefined();
  });

  it("should switch from login to registration", async () => {
    render(<AuthModal />);

    openModal();

    fireEvent.click(
      screen.getByRole("button", {
        name: content.switchToRegister,
      }),
    );

    expect(
      await screen.findByRole("dialog", {
        name: content.registerTitle,
      }),
    ).toBeDefined();

    expect(
      screen.getByText("Register form"),
    ).toBeDefined();

    expect(
      screen.queryByText("Login form"),
    ).toBeNull();
  });

  it("should switch back to login", async () => {
    render(<AuthModal />);

    openModal();

    fireEvent.click(
      screen.getByRole("button", {
        name: content.switchToRegister,
      }),
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: content.switchToLogin,
      }),
    );

    expect(
      await screen.findByText("Login form"),
    ).toBeDefined();
  });

  it("should close the modal using the close button", async () => {
    render(<AuthModal />);

    openModal();

    fireEvent.click(
      screen.getByRole("button", {
        name: content.close,
      }),
    );

    await waitFor(() => {
      expect(
        screen.queryByRole("dialog"),
      ).toBeNull();
    });
  });

  it("should close the modal when Escape is pressed", async () => {
    render(<AuthModal />);

    openModal();

    fireEvent.keyDown(document, {
      key: "Escape",
      code: "Escape",
    });

    await waitFor(() => {
      expect(
        screen.queryByRole("dialog"),
      ).toBeNull();
    });
  });

  it("should hide the authentication trigger while loading", () => {
    mockAuthState({ status: "loading" });

    render(<AuthModal />);

    expect(
      screen.queryByRole("button", {
        name: content.trigger,
      }),
    ).toBeNull();
  });

  it("should close after successful authentication", async () => {
    const { rerender } = render(<AuthModal />);

    openModal();

    mockAuthState({
      status: "authenticated",
      currentSession,
    });

    rerender(<AuthModal />);

    await waitFor(() => {
      expect(
        screen.queryByRole("dialog"),
      ).toBeNull();
    });

    expect(
      screen.queryByRole("button", {
        name: content.trigger,
      }),
    ).toBeNull();
  });

  it("should keep the modal open when MFA is required", async () => {
    const { rerender } = render(<AuthModal />);

    openModal();

    mockAuthState({
      status: "mfa_required",
      currentSession: {
        ...currentSession,
        mfaRequirement: "verification_required",
      },
    });

    rerender(<AuthModal />);

    expect(
      await screen.findByRole("dialog", {
        name: content.mfaTitle,
      }),
    ).toBeDefined();

    expect(
      screen.getByText(content.mfaRequired),
    ).toBeDefined();

    expect(
      screen.queryByText("Login form"),
    ).toBeNull();
  });

  it("should open the forgot password form", async () => {
    render(<AuthModal />);

    openModal();
    openForgotPassword();

    expect(
      await screen.findByRole("dialog", {
        name: forgotContent.title,
      }),
    ).toBeDefined();

    expect(
      screen.getByText("Forgot password form"),
    ).toBeDefined();

    expect(
      screen.queryByText("Login form"),
    ).toBeNull();
  });

  it("should return from forgot password to login", async () => {
    render(<AuthModal />);

    openModal();
    openForgotPassword();

    fireEvent.click(
      screen.getByRole("button", {
        name: forgotContent.backToLogin,
      }),
    );

    expect(
      await screen.findByRole("dialog", {
        name: content.loginTitle,
      }),
    ).toBeDefined();

    expect(
      screen.getByText("Login form"),
    ).toBeDefined();

    expect(
      screen.queryByText("Forgot password form"),
    ).toBeNull();
  });

  it("should hide the forgot password link during registration", () => {
    render(<AuthModal />);

    openModal();

    fireEvent.click(
      screen.getByRole("button", {
        name: content.switchToRegister,
      }),
    );

    expect(
      screen.queryByRole("button", {
        name: forgotContent.link,
      }),
    ).toBeNull();
  });

  it("should reset to login after closing the forgot password form", async () => {
    render(<AuthModal />);

    openModal();
    openForgotPassword();

    fireEvent.click(
      screen.getByRole("button", {
        name: content.close,
      }),
    );

    await waitFor(() => {
      expect(
        screen.queryByRole("dialog"),
      ).toBeNull();
    });

    openModal();

    expect(
      await screen.findByText("Login form"),
    ).toBeDefined();

    expect(
      screen.queryByText("Forgot password form"),
    ).toBeNull();
  });

  it("should hide the forgot password link when MFA is required", async () => {
    const { rerender } = render(<AuthModal />);

    openModal();

    mockAuthState({
      status: "mfa_required",
      currentSession: {
        ...currentSession,
        mfaRequirement: "verification_required",
      },
    });

    rerender(<AuthModal />);

    expect(
      await screen.findByRole("dialog", {
        name: content.mfaTitle,
      }),
    ).toBeDefined();

    expect(
      screen.queryByRole("button", {
        name: forgotContent.link,
      }),
    ).toBeNull();
  });
});