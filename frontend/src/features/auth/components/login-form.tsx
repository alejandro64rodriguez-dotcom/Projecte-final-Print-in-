"use client";

import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";

import { useAuth } from "../hooks/use-auth";
import { loginSchema } from "../schemas/auth.schema";
import { createRegistrationService } from "../services/registration.service";

import {
  getAuthErrorMessage,
  isEmailNotVerifiedError,
} from "../utils/get-auth-error-message";

import content from "../content/login-form.json";
import resendContent from "../content/resend-verification.json";

type LoginFormInput = z.input<typeof loginSchema>;
type LoginFormOutput = z.output<typeof loginSchema>;

type ResendStatus =
  | "idle"
  | "sending"
  | "success"
  | "error";

export function LoginForm() {
  const { login } = useAuth();

  const [showPassword, setShowPassword] =
    useState(false);

  const [confirmationEmail, setConfirmationEmail] =
    useState<string | null>(null);

  const [resendStatus, setResendStatus] =
    useState<ResendStatus>("idle");

  const isResending = resendStatus === "sending";

  const id = useId();

  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormInput, unknown, LoginFormOutput>({
    resolver: zodResolver(loginSchema),

    defaultValues: {
      email: "",
      password: "",
      rememberMe: false,
    },
  });

  async function onSubmit(data: LoginFormOutput) {
    setConfirmationEmail(null);
    setResendStatus("idle");

    try {
      await login(data);
    } catch (error) {
      if (isEmailNotVerifiedError(error)) {
        setConfirmationEmail(data.email);
      }

      setError("root.server", {
        type: "server",
        message: getAuthErrorMessage(error),
      });
    }
  }

  async function handleResendVerification() {
    if (
      !confirmationEmail ||
      isResending ||
      isSubmitting
    ) {
      return;
    }

    setResendStatus("sending");

    try {
      const registrationService =
        createRegistrationService();

      await registrationService.resendVerificationEmail(
        confirmationEmail,
      );

      setResendStatus("success");
    } catch {
      setResendStatus("error");
    }
  }

  function handleEmailChange() {
    setConfirmationEmail(null);
    setResendStatus("idle");
    clearErrors("root.server");
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      aria-busy={isSubmitting || isResending}
      className="flex w-full flex-col gap-5"
    >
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
          readOnly={isSubmitting || isResending}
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

      <div className="flex flex-col gap-2">
        <label
          htmlFor={`${id}-password`}
          className="text-sm font-medium"
        >
          {content.password}
        </label>

        <div className="flex flex-col gap-2">
          <input
            id={`${id}-password`}
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            aria-invalid={Boolean(errors.password)}
            aria-describedby={
              errors.password
                ? `${id}-password-error`
                : undefined
            }
            className="w-full rounded-lg border px-4 py-3"
            {...register("password")}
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
        </div>

        {errors.password?.message && (
          <p
            id={`${id}-password-error`}
            role="alert"
            className="text-sm text-red-600"
          >
            {errors.password.message}
          </p>
        )}
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          {...register("rememberMe")}
        />

        {content.rememberMe}
      </label>

      {errors.root?.server?.message && (
        <p role="alert" className="text-sm text-red-600">
          {errors.root.server.message}
        </p>
      )}

      {confirmationEmail && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={handleResendVerification}
            disabled={isResending || isSubmitting}
            className="self-start text-sm font-medium underline disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isResending
              ? resendContent.submitting
              : resendContent.submit}
          </button>

          {resendStatus === "success" && (
            <p
              role="status"
              className="text-sm text-green-700"
            >
              {resendContent.success}
            </p>
          )}

          {resendStatus === "error" && (
            <p
              role="alert"
              className="text-sm text-red-600"
            >
              {resendContent.error}
            </p>
          )}
        </div>
      )}

      <button
        type="submit"
        disabled={isSubmitting || isResending}
        className="rounded-lg bg-zinc-900 px-4 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSubmitting
          ? content.submitting
          : content.submit}
      </button>
    </form>
  );
}