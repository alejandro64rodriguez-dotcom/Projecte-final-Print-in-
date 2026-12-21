"use client";

import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";

import { registerSchema } from "../schemas/auth.schema";

import {
  createRegistrationService,
} from "../services/registration.service";

import {
  getAuthErrorMessage,
} from "../utils/get-auth-error-message";

import content from "../content/register-form.json";

type RegisterFormInput = z.input<typeof registerSchema>;
type RegisterFormOutput = z.output<typeof registerSchema>;

const fields = [
  {
    name: "firstName",
    label: content.firstName,
    type: "text",
    autoComplete: "given-name",
  },
  {
    name: "lastName",
    label: content.lastName,
    type: "text",
    autoComplete: "family-name",
  },
  {
    name: "email",
    label: content.email,
    type: "email",
    autoComplete: "email",
  },
  {
    name: "password",
    label: content.password,
    type: "password",
    autoComplete: "new-password",
  },
  {
    name: "confirmPassword",
    label: content.confirmPassword,
    type: "password",
    autoComplete: "new-password",
  },
] as const;

export function RegisterForm() {
  const id = useId();

  const [showPasswords, setShowPasswords] = useState(false);

  const [registered, setRegistered] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<
    RegisterFormInput,
    unknown,
    RegisterFormOutput
  >({
    resolver: zodResolver(registerSchema),

    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(data: RegisterFormOutput) {
    try {
      const registrationService = createRegistrationService();

      await registrationService.register(data);

      reset();

      setRegistered(true);
    } catch (error) {
      setError("root.server", {
        type: "server",
        message: getAuthErrorMessage(error),
      });
    }
  }

  if (registered) {
    return (
      <p
        role="status"
        className="rounded-lg border border-green-500 p-4 text-green-700"
      >
        {content.success}
      </p>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      aria-busy={isSubmitting}
      className="flex w-full flex-col gap-5"
    >
      {fields.map((field) => {
        const fieldId = `${id}-${field.name}`;

        const error = errors[field.name];

        const inputType =
          field.type === "password" && showPasswords
            ? "text"
            : field.type;

        return (
          <div
            key={field.name}
            className="flex flex-col gap-2"
          >
            <label
              htmlFor={fieldId}
              className="text-sm font-medium"
            >
              {field.label}
            </label>

            <input
              id={fieldId}
              type={inputType}
              autoComplete={field.autoComplete}
              aria-invalid={Boolean(error)}
              aria-describedby={
                error ? `${fieldId}-error` : undefined
              }
              className="w-full rounded-lg border px-4 py-3"
              {...register(field.name)}
            />

            {error?.message && (
              <p
                id={`${fieldId}-error`}
                role="alert"
                className="text-sm text-red-600"
              >
                {error.message}
              </p>
            )}
          </div>
        );
      })}

      <button
        type="button"
        onClick={() =>
          setShowPasswords((previous) => !previous)
        }
        className="self-end text-sm font-medium underline"
      >
        {showPasswords
          ? content.hidePasswords
          : content.showPasswords}
      </button>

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