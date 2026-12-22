// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MfaVerificationForm } from "./mfa-verification-form";

const { submit, register, state } = vi.hoisted(() => ({
  submit: vi.fn(),
  register: vi.fn(),
  state: {
    isSubmitting: false,
    serverError: "",
  },
}));

vi.mock("../hooks/use-mfa-verification", () => ({
  useMfaVerification: () => ({
    form: {
      register,
      formState: {
        isSubmitting: state.isSubmitting,
        errors: {
          root: state.serverError
            ? {
                server: {
                  message: state.serverError,
                },
              }
            : undefined,
        },
      },
    },
    success: false,
    submit,
  }),
}));

describe("MfaVerificationForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    state.isSubmitting = false;
    state.serverError = "";

    submit.mockImplementation((event) => {
      event.preventDefault();
    });
  });

  afterEach(cleanup);

  it("submits the verification form", async () => {
    const user = userEvent.setup();

    render(<MfaVerificationForm factorId="factor-123" />);

    await user.type(screen.getByLabelText("Código de verificación"), "123456");

    await user.click(screen.getByRole("button", { name: "Verificar código" }));

    expect(submit).toHaveBeenCalledTimes(1);
  });

  it("displays a server error", () => {
    state.serverError = "El código de verificación no es válido";

    render(<MfaVerificationForm factorId="factor-123" />);

    expect(screen.getByRole("alert")).toHaveTextContent(state.serverError);
  });

  it("prevents submission while verification is pending", async () => {
    const user = userEvent.setup();

    state.isSubmitting = true;

    render(<MfaVerificationForm factorId="factor-123" />);

    const button = screen.getByRole("button", { name: "Verificando..." });

    expect(button).toBeDisabled();

    await user.click(button);

    expect(submit).not.toHaveBeenCalled();
  });
});