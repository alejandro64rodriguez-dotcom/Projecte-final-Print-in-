"use client";

import { useId, useState } from "react";

import { useResetPasswordForm } from "../hooks/use-reset-password-form";
import { PasswordField } from "./password-field";

import content from "../content/reset-password-form.json";
import errorContent from "../content/auth-errors.json";

interface ResetPasswordFormProps {
  readonly tokenHash: string;
}

export function ResetPasswordForm({
  tokenHash,
}: ResetPasswordFormProps) {
  const id = useId();

  const [showPassword, setShowPassword] =
    useState(false);

  const { form, success, submit } =
    useResetPasswordForm(tokenHash);

  const {
    register,
    formState: { errors, isSubmitting },
  } = form;

  if (!tokenHash.trim()) {
    return (
      <p role="alert" className="text-sm text-red-600">
        {errorContent.INVALID_RECOVERY_TOKEN}
      </p>
    );
  }

  if (success) {
    return (
      <p role="status" className="text-sm text-green-700">
        {content.success}
      </p>
    );
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-busy={isSubmitting}
      className="flex w-full flex-col gap-5"
    >
      <p className="text-sm">
        {content.description}
      </p>

      <input
        type="hidden"
        {...register("tokenHash")}
      />

      <PasswordField
        id={`${id}-password`}
        label={content.password}
        showPassword={showPassword}
        readOnly={isSubmitting}
        autoComplete="new-password"
        error={errors.password?.message}
        registration={register("password")}
      />

      <PasswordField
        id={`${id}-confirm-password`}
        label={content.confirmPassword}
        showPassword={showPassword}
        readOnly={isSubmitting}
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        registration={register("confirmPassword")}
      />

      <button
        type="button"
        onClick={() =>
          setShowPassword((previous) => !previous)
        }
        className="self-end text-sm font-medium underline"
      >
        {showPassword
          ? content.hidePassword
          : content.showPassword}
      </button>

      {errors.tokenHash?.message && (
        <p role="alert" className="text-sm text-red-600">
          {errors.tokenHash.message}
        </p>
      )}

      {errors.root?.server?.message && (
        <p role="alert" className="text-sm text-red-600">
          {errors.root.server.message}
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="rounded-lg bg-zinc-900 px-4 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSubmitting
          ? content.submitting
          : content.submit}
      </button>
    </form>
  );
}