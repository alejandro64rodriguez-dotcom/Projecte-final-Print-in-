"use client";

import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";

import { forgotPasswordSchema } from "../schemas/auth-actions.schema";
import { createPasswordRecoveryService } from "../services/password-recovery.service";

import content from "../content/forgot-password-form.json";

type ForgotPasswordFormInput = z.input<
  typeof forgotPasswordSchema
>;

type ForgotPasswordFormOutput = z.output<
  typeof forgotPasswordSchema
>;

export function ForgotPasswordForm() {
  const id = useId();

  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<
    ForgotPasswordFormInput,
    unknown,
    ForgotPasswordFormOutput
  >({
    resolver: zodResolver(forgotPasswordSchema),

    defaultValues: {
      email: "",
    },
  });

  async function onSubmit(
    data: ForgotPasswordFormOutput,
  ) {
    setSuccess(false);

    try {
      const passwordRecoveryService =
        createPasswordRecoveryService();

      await passwordRecoveryService.forgotPassword(
        data.email,
      );

      setSuccess(true);
    } catch {
      setError("root.server", {
        type: "server",
        message: content.error,
      });
    }
  }

  function handleEmailChange() {
    setSuccess(false);
    clearErrors("root.server");
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      aria-busy={isSubmitting}
      className="flex w-full flex-col gap-5"
    >
      <p className="text-sm">
        {content.description}
      </p>

      <div className="flex flex-col gap-2">
        <label
          htmlFor={`${id}-email`}
          className="text-sm font-medium"
        >
          {content.email}
        </label>

        <input
          id={`${id}-email`}
          type="email"
          autoComplete="email"
          readOnly={isSubmitting}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={
            errors.email
              ? `${id}-email-error`
              : undefined
          }
          className="w-full rounded-lg border px-4 py-3"
          {...register("email", {
            onChange: handleEmailChange,
          })}
        />

        {errors.email?.message && (
          <p
            id={`${id}-email-error`}
            role="alert"
            className="text-sm text-red-600"
          >
            {errors.email.message}
          </p>
        )}
      </div>

      {errors.root?.server?.message && (
        <p
          role="alert"
          className="text-sm text-red-600"
        >
          {errors.root.server.message}
        </p>
      )}

      {success && (
        <p
          role="status"
          className="text-sm text-green-700"
        >
          {content.success}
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