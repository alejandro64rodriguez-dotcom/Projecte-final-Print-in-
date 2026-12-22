"use client";

import { useMfaVerification } from "../hooks/use-mfa-verification";

interface MfaVerificationFormProps {
  factorId: string;
}

export function MfaVerificationForm({
  factorId,
}: MfaVerificationFormProps) {
  const { form, success, submit } = useMfaVerification(factorId);

  const {
    register,
    formState: { errors, isSubmitting },
  } = form;

  if (success) {
    return (
      <p role="status">
        Identidad verificada correctamente.
      </p>
    );
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold">
          Verificación en dos pasos
        </h2>

        <p>
          Introduce el código de seis dígitos de tu aplicación
          de autenticación.
        </p>

        <label htmlFor="mfa-code">
          Código de verificación
        </label>

        <input
          {...register("code")}
          id="mfa-code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          disabled={isSubmitting}
          aria-invalid={Boolean(errors.code)}
          aria-describedby={
            errors.code ? "mfa-code-error" : undefined
          }
          className="rounded-md border p-3 text-center text-xl"
        />

        {errors.code && (
          <p
            id="mfa-code-error"
            role="alert"
            className="text-sm text-red-600"
          >
            {errors.code.message}
          </p>
        )}
      </div>

      {errors.root?.server?.message && (
        <p role="alert" className="text-sm text-red-600">
          {errors.root.server.message}
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="rounded-md bg-black px-4 py-3 text-white disabled:opacity-50"
      >
        {isSubmitting ? "Verificando..." : "Verificar código"}
      </button>
    </form>
  );
}