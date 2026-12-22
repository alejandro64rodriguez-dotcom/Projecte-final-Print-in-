"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";

import { resetPasswordSchema } from "../schemas/auth-actions.schema";
import { createPasswordRecoveryService } from "../services/password-recovery.service";
import { getAuthErrorMessage } from "../utils/get-auth-error-message";

type ResetPasswordFormInput = z.input<
  typeof resetPasswordSchema
>;

type ResetPasswordFormOutput = z.output<
  typeof resetPasswordSchema
>;

export function useResetPasswordForm(
  tokenHash: string,
) {
  const [success, setSuccess] = useState(false);

  const form = useForm<
    ResetPasswordFormInput,
    unknown,
    ResetPasswordFormOutput
  >({
    resolver: zodResolver(resetPasswordSchema),

    defaultValues: {
      tokenHash,
      password: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(
    data: ResetPasswordFormOutput,
  ) {
    setSuccess(false);

    try {
      const passwordRecoveryService =
        createPasswordRecoveryService();

      await passwordRecoveryService.resetPassword(
        data,
      );

      form.reset();

      setSuccess(true);
    } catch (error) {
      form.setError("root.server", {
        type: "server",
        message: getAuthErrorMessage(error),
      });
    }
  }

  return {
    form,
    success,
    submit: form.handleSubmit(onSubmit),
  };
}