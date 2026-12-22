"use client";

import type { ReactNode } from "react";

import { useAuth } from "../hooks/use-auth";
import type { UserRole } from "../types/auth.types";

import content from "../content/auth-guard.json";

interface AuthGuardProps {
  readonly children: ReactNode;
  readonly allowedRoles?: readonly UserRole[];
}

export function AuthGuard({
  children,
  allowedRoles = ["user", "admin"],
}: AuthGuardProps) {
  const { state } = useAuth();

  switch (state.status) {
    case "loading":
      return (
        <p role="status">{content.loading}</p>
      );

    case "anonymous":
      return (
        <p role="status">{content.anonymous}</p>
      );

    case "mfa_required":
      return (
        <p role="status">{content.mfaRequired}</p>
      );

    case "error":
      return (
        <p role="alert">{content.error}</p>
      );

    case "authenticated":
      if (
        !allowedRoles.includes(
          state.currentSession.user.role,
        )
      ) {
        return (
          <p role="alert">{content.forbidden}</p>
        );
      }

      return <>{children}</>;
  }
}