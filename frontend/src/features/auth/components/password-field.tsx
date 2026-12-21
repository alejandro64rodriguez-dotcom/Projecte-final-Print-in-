"use client";

import type {
  UseFormRegisterReturn,
} from "react-hook-form";

interface PasswordFieldProps {
  readonly id: string;
  readonly label: string;
  readonly showPassword: boolean;
  readonly readOnly?: boolean;
  readonly error?: string;
  readonly autoComplete:
    | "new-password"
    | "current-password";
  readonly registration: UseFormRegisterReturn;
}

export function PasswordField({
  id,
  label,
  showPassword,
  readOnly = false,
  error,
  autoComplete,
  registration,
}: PasswordFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={id}
        className="text-sm font-medium"
      >
        {label}
      </label>

      <input
        id={id}
        type={showPassword ? "text" : "password"}
        autoComplete={autoComplete}
        readOnly={readOnly}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? `${id}-error` : undefined
        }
        className="w-full rounded-lg border px-4 py-3"
        {...registration}
      />

      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-sm text-red-600"
        >
          {error}
        </p>
      )}
    </div>
  );
}