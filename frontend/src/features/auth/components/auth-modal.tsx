"use client";

import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";

import { useAuth } from "../hooks/use-auth";

import { LoginForm } from "./login-form";
import { RegisterForm } from "./register-form";
import { ForgotPasswordForm } from "./forgot-password-form";

import content from "../content/auth-modal.json";
import forgotContent from "../content/forgot-password-form.json";

type AuthMode =
  | "login"
  | "register"
  | "forgotPassword";

interface AuthDialogProps {
  readonly requiresMfa: boolean;
}

function AuthDialog({
  requiresMfa,
}: AuthDialogProps) {
  const [mode, setMode] =
    useState<AuthMode>("login");

  const titles: Record<AuthMode, string> = {
    login: content.loginTitle,
    register: content.registerTitle,
    forgotPassword: forgotContent.title,
  };

  const title = requiresMfa
    ? content.mfaTitle
    : titles[mode];

  function handleOpenChange(open: boolean) {
    if (!open) {
      setMode("login");
    }
  }

  return (
    <Dialog.Root onOpenChange={handleOpenChange}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="rounded-lg bg-zinc-900 px-6 py-3 font-semibold text-white"
        >
          {requiresMfa
            ? content.mfaTrigger
            : content.trigger}
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-50 bg-black/60"
        />

        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[90vw] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-white p-8 text-zinc-900 shadow-xl"
        >
          <Dialog.Title className="mb-6 pr-16 text-2xl font-bold">
            {title}
          </Dialog.Title>

          <Dialog.Description className="sr-only">
            {content.description}
          </Dialog.Description>

          <Dialog.Close asChild>
            <button
              type="button"
              className="absolute right-4 top-4 text-sm font-medium"
            >
              {content.close}
            </button>
          </Dialog.Close>

          {requiresMfa ? (
            <p role="status">
              {content.mfaRequired}
            </p>
          ) : (
            <>
              {mode === "login" && (
                <>
                  <LoginForm />

                  <button
                    type="button"
                    onClick={() =>
                      setMode("forgotPassword")
                    }
                    className="mt-4 w-full text-center text-sm font-medium underline"
                  >
                    {forgotContent.link}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setMode("register")
                    }
                    className="mt-6 w-full text-center text-sm font-medium underline"
                  >
                    {content.switchToRegister}
                  </button>
                </>
              )}

              {mode === "register" && (
                <>
                  <RegisterForm />

                  <button
                    type="button"
                    onClick={() =>
                      setMode("login")
                    }
                    className="mt-6 w-full text-center text-sm font-medium underline"
                  >
                    {content.switchToLogin}
                  </button>
                </>
              )}

              {mode === "forgotPassword" && (
                <>
                  <ForgotPasswordForm />

                  <button
                    type="button"
                    onClick={() =>
                      setMode("login")
                    }
                    className="mt-6 w-full text-center text-sm font-medium underline"
                  >
                    {forgotContent.backToLogin}
                  </button>
                </>
              )}
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function AuthModal() {
  const { state } = useAuth();

  if (
    state.status === "loading" ||
    state.status === "authenticated"
  ) {
    return null;
  }

  return (
    <AuthDialog
      requiresMfa={state.status === "mfa_required"}
    />
  );
}