import { z } from "zod";

import {
  emailSchema,
  passwordSchema,
} from "./auth.schema";

import content from "../content/auth-errors.json";

export const verifyEmailSchema = z.object({
  tokenHash: z.string().refine(
    (value) => value.trim().length > 0,
    {
      error: content.INVALID_VERIFICATION_TOKEN,
    },
  ),
});

export const resendVerificationEmailSchema = z.object({
  email: emailSchema,
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    tokenHash: z.string().refine(
      (value) => value.trim().length > 0,
      {
        error: content.INVALID_RECOVERY_TOKEN,
      },
    ),

    password: passwordSchema,

    confirmPassword: z.string().refine(
      (value) => value.length > 0,
      {
        error: content.PASSWORD_REQUIRED,
        abort: true,
      },
    ),
  })
  .refine(
    (data) => data.password === data.confirmPassword,
    {
      error: content.PASSWORDS_DO_NOT_MATCH,
      path: ["confirmPassword"],
    },
  );

const factorIdSchema = z.uuid({
  error: content.INVALID_MFA_FACTOR_ID,
});

const challengeIdSchema = z.uuid({
  error: content.INVALID_MFA_CHALLENGE_ID,
});

export const challengeMfaSchema = z.object({
  factorId: factorIdSchema,
});

export const verifyMfaSchema = z.object({
  factorId: factorIdSchema,

  challengeId: challengeIdSchema,

  code: z
    .string({
      error: content.INVALID_MFA_CODE,
    })
    .regex(/^[0-9]{6}$/, {
      error: content.INVALID_MFA_CODE,
    }),
});