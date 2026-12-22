// @vitest-environment jsdom

import {
  afterEach,
  describe,
  expect,
  it,
} from "vitest";

import {
  cleanup,
  render,
  screen,
} from "@testing-library/react";

import { useForm } from "react-hook-form";

import { PasswordField } from "./password-field";

interface TestFieldProps {
  showPassword?: boolean;
  readOnly?: boolean;
  error?: string;
}

function TestField({
  showPassword = false,
  readOnly = false,
  error,
}: TestFieldProps) {
  const { register } = useForm<{
    password: string;
  }>();

  return (
    <PasswordField
      id="password"
      label="Contraseña"
      showPassword={showPassword}
      readOnly={readOnly}
      autoComplete="new-password"
      error={error}
      registration={register("password")}
    />
  );
}

describe("PasswordField", () => {
  afterEach(cleanup);

  it("should render a password field with its label", () => {
    render(<TestField />);

    expect(
      screen.getByLabelText("Contraseña"),
    ).toBeDefined();
  });

  it("should hide the password by default", () => {
    render(<TestField />);

    expect(
      screen
        .getByLabelText("Contraseña")
        .getAttribute("type"),
    ).toBe("password");
  });

  it("should display the password when requested", () => {
    render(<TestField showPassword />);

    expect(
      screen
        .getByLabelText("Contraseña")
        .getAttribute("type"),
    ).toBe("text");
  });

  it("should display a validation error", () => {
    render(
      <TestField error="Contraseña incorrecta" />,
    );

    expect(
      screen.getByRole("alert").textContent,
    ).toBe("Contraseña incorrecta");

    expect(
      screen
        .getByLabelText("Contraseña")
        .getAttribute("aria-invalid"),
    ).toBe("true");
  });

  it("should associate the error with the input", () => {
    render(
      <TestField error="Contraseña incorrecta" />,
    );

    expect(
      screen
        .getByLabelText("Contraseña")
        .getAttribute("aria-describedby"),
    ).toBe("password-error");

    expect(
      screen.getByRole("alert").id,
    ).toBe("password-error");
  });

  it("should not display an error when the field is valid", () => {
    render(<TestField />);

    expect(
      screen.queryByRole("alert"),
    ).toBeNull();

    expect(
      screen
        .getByLabelText("Contraseña")
        .getAttribute("aria-invalid"),
    ).toBe("false");
  });

  it("should support read-only mode", () => {
    render(<TestField readOnly />);

    const input = screen.getByLabelText(
      "Contraseña",
    ) as HTMLInputElement;

    expect(input.readOnly).toBe(true);
  });

  it("should configure autocomplete", () => {
    render(<TestField />);

    expect(
      screen
        .getByLabelText("Contraseña")
        .getAttribute("autocomplete"),
    ).toBe("new-password");
  });
});