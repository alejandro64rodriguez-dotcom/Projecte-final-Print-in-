import { z } from "zod";

import content from "../content/auth-errors.json";

const MIN_PASSWORD_LENGTH = 8;

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, {
    error: content.INVALID_EMAIL,
  });

const requiredPasswordSchema = z
  .string()
  .refine((value) => value.length > 0, {
    error: content.PASSWORD_REQUIRED,
    abort: true,
  });

export const passwordSchema = requiredPasswordSchema
  .refine((value) => value.length >= MIN_PASSWORD_LENGTH, {
    error: content.PASSWORD_TOO_SHORT,
    abort: true,
  })
  .refine((value) => /[A-Z]/.test(value), {
    error: content.PASSWORD_UPPERCASE_REQUIRED,
    abort: true,
  })
  .refine((value) => /[a-z]/.test(value), {
    error: content.PASSWORD_LOWERCASE_REQUIRED,
    abort: true,
  })
  .refine((value) => /[0-9]/.test(value), {
    error: content.PASSWORD_NUMBER_REQUIRED,
    abort: true,
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: requiredPasswordSchema,
  rememberMe: z.boolean().optional(),
});

export const registerSchema = z
  .object({
    firstName: z.string().trim().min(1, {
      error: content.FIRST_NAME_REQUIRED,
    }),

    lastName: z.string().trim().min(1, {
      error: content.LAST_NAME_REQUIRED,
    }),

    email: emailSchema,

    password: passwordSchema,

    confirmPassword: requiredPasswordSchema,
  })
  .refine(
    (data) => data.password === data.confirmPassword,
    {
      error: content.PASSWORDS_DO_NOT_MATCH,
      path: ["confirmPassword"],
    },
  );