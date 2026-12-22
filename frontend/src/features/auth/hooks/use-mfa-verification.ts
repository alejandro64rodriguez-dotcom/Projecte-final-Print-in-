"use client";

import {
  useRef,
  useState,
  type BaseSyntheticEvent,
} from "react";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";

import { useAuth } from "./use-auth";

import {
  challengeMfaSchema,
  verifyMfaSchema,
} from "../schemas/auth-actions.schema";

import { getAuthErrorMessage } from "../utils/get-auth-error-message";

const mfaCodeSchema = verifyMfaSchema.pick({
  code: true,
});

type MfaCodeInput = z.infer<typeof mfaCodeSchema>;

export function useMfaVerification(factorId: string) {
  const { challengeMfa, verifyMfa } = useAuth();

  const [success, setSuccess] = useState(false);

  const verificationLocked = useRef(false);

  const form = useForm<MfaCodeInput>({
    resolver: zodResolver(mfaCodeSchema),

    defaultValues: {
      code: "",
    },
  });

  async function onSubmit(data: MfaCodeInput) {
    if (verificationLocked.current) {
      return;
    }

    verificationLocked.current = true;

    setSuccess(false);

    try {
      const challengeInput =
        challengeMfaSchema.parse({ factorId });

      const challenge = await challengeMfa(
        challengeInput.factorId,
      );

      const verificationInput = verifyMfaSchema.parse({
        factorId,
        challengeId: challenge.id,
        code: data.code,
      });

      await verifyMfa(verificationInput);

      form.reset();

      setSuccess(true);
    } catch (error) {
      verificationLocked.current = false;

      form.setError("root.server", {
        type: "server",
        message: getAuthErrorMessage(error),
      });
    }
  }

  async function submit(
    event?: BaseSyntheticEvent,
  ): Promise<void> {
    await form.handleSubmit(onSubmit)(event);
  }

  return {
    form,
    success,
    submit,
  };
}