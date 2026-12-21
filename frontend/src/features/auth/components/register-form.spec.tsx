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

import { AxiosError } from "axios";

import { RegisterForm } from "./register-form";

import {
  createRegistrationService,
} from "../services/registration.service";

import type { RegisterInput } from "../types/auth.types";

import content from "../content/register-form.json";
import errors from "../content/auth-errors.json";

vi.mock("../services/registration.service", () => ({
  createRegistrationService: vi.fn(),
}));

const registerUser =
  vi.fn<(input: RegisterInput) => Promise<void>>();

function fillRegistrationFields(
  password = "SecurePassword2026",
) {
  fireEvent.change(
    screen.getByLabelText(content.firstName),
    {
      target: { value: "  John  " },
    },
  );

  fireEvent.change(
    screen.getByLabelText(content.lastName),
    {
      target: { value: "  Doe  " },
    },
  );

  fireEvent.change(
    screen.getByLabelText(content.email),
    {
      target: { value: "USER@Example.COM" },
    },
  );

  fireEvent.change(
    screen.getByLabelText(content.password, {
      exact: true,
    }),
    {
      target: { value: password },
    },
  );

  fireEvent.change(
    screen.getByLabelText(content.confirmPassword),
    {
      target: { value: password },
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

describe("RegisterForm", () => {
  beforeEach(() => {
    vi.resetAllMocks();

    registerUser.mockResolvedValue(undefined);

    vi.mocked(createRegistrationService).mockReturnValue({
      register: registerUser,
      verifyEmail: vi.fn(),
      resendVerificationEmail: vi.fn(),
    });
  });

  afterEach(cleanup);

  it("should render all registration fields", () => {
    render(<RegisterForm />);

    expect(
      screen.getByLabelText(content.firstName),
    ).toBeDefined();

    expect(
      screen.getByLabelText(content.lastName),
    ).toBeDefined();

    expect(
      screen.getByLabelText(content.email),
    ).toBeDefined();

    expect(
      screen.getByLabelText(content.password),
    ).toBeDefined();

    expect(
      screen.getByLabelText(content.confirmPassword),
    ).toBeDefined();
  });

  it("should reject empty registration fields", async () => {
    render(<RegisterForm />);

    submitForm();

    expect(
      await screen.findByText(errors.FIRST_NAME_REQUIRED),
    ).toBeDefined();

    expect(
      await screen.findByText(errors.LAST_NAME_REQUIRED),
    ).toBeDefined();

    expect(
      await screen.findByText(errors.INVALID_EMAIL),
    ).toBeDefined();

    expect(registerUser).not.toHaveBeenCalled();
  });

  it("should reject an invalid email", async () => {
    render(<RegisterForm />);

    fillRegistrationFields();

    fireEvent.change(
      screen.getByLabelText(content.email),
      {
        target: { value: "invalid-email" },
      },
    );

    submitForm();

    expect(
      await screen.findByText(errors.INVALID_EMAIL),
    ).toBeDefined();

    expect(registerUser).not.toHaveBeenCalled();
  });

  it("should reject passwords shorter than 8 characters", async () => {
    render(<RegisterForm />);

    fillRegistrationFields("Abcd123");
    submitForm();

    expect(
      await screen.findByText(errors.PASSWORD_TOO_SHORT),
    ).toBeDefined();

    expect(registerUser).not.toHaveBeenCalled();
  });

  it("should accept a password with exactly 8 characters", async () => {
    render(<RegisterForm />);

    const password = "Abcde123";

    fillRegistrationFields(password);
    submitForm();

    await waitFor(() => {
      expect(registerUser).toHaveBeenCalledWith({
        firstName: "John",
        lastName: "Doe",
        email: "user@example.com",
        password,
        confirmPassword: password,
      });
    });
  });

  it("should reject passwords that do not match", async () => {
    render(<RegisterForm />);

    fillRegistrationFields();

    fireEvent.change(
      screen.getByLabelText(content.confirmPassword),
      {
        target: { value: "DifferentPassword2026" },
      },
    );

    submitForm();

    expect(
      await screen.findByText(errors.PASSWORDS_DO_NOT_MATCH),
    ).toBeDefined();

    expect(registerUser).not.toHaveBeenCalled();
  });

  it("should submit normalized registration data", async () => {
    render(<RegisterForm />);

    fillRegistrationFields();
    submitForm();

    await waitFor(() => {
      expect(registerUser).toHaveBeenCalledWith({
        firstName: "John",
        lastName: "Doe",
        email: "user@example.com",
        password: "SecurePassword2026",
        confirmPassword: "SecurePassword2026",
      });
    });
  });

  it("should display the email verification message after registration", async () => {
    render(<RegisterForm />);

    fillRegistrationFields();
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

  it("should display a registration error", async () => {
    registerUser.mockRejectedValue(
      new AxiosError("Network error", "ERR_NETWORK"),
    );

    render(<RegisterForm />);

    fillRegistrationFields();
    submitForm();

    expect(
      await screen.findByText(errors.NETWORK_ERROR),
    ).toBeDefined();
  });

  it("should hide both passwords by default", () => {
    render(<RegisterForm />);

    const password = screen.getByLabelText(
      content.password,
      { exact: true },
    );

    const confirmation = screen.getByLabelText(
      content.confirmPassword,
    );

    expect(password.getAttribute("type")).toBe("password");

    expect(
      confirmation.getAttribute("type"),
    ).toBe("password");
  });

  it("should toggle both passwords visibility", () => {
    render(<RegisterForm />);

    const password = screen.getByLabelText(
      content.password,
      { exact: true },
    );

    const confirmation = screen.getByLabelText(
      content.confirmPassword,
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: content.showPasswords,
      }),
    );

    expect(password.getAttribute("type")).toBe("text");

    expect(
      confirmation.getAttribute("type"),
    ).toBe("text");

    fireEvent.click(
      screen.getByRole("button", {
        name: content.hidePasswords,
      }),
    );

    expect(password.getAttribute("type")).toBe("password");

    expect(
      confirmation.getAttribute("type"),
    ).toBe("password");
  });

  it("should disable submission while registration is pending", async () => {
    let resolveRegistration!: () => void;

    registerUser.mockReturnValue(
      new Promise<void>((resolve) => {
        resolveRegistration = resolve;
      }),
    );

    render(<RegisterForm />);

    fillRegistrationFields();
    submitForm();

    const button = (
      await screen.findByRole("button", {
        name: content.submitting,
      })
    ) as HTMLButtonElement;

    expect(button.disabled).toBe(true);

    await act(async () => {
      resolveRegistration();
    });

    expect(
      await screen.findByText(content.success),
    ).toBeDefined();
  });
});