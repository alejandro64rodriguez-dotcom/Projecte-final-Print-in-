"use client";

import { useRef, useState } from "react";

import { useAuth } from "./use-auth";
import { getAuthErrorMessage } from "../utils/get-auth-error-message";

import type { MfaEnrollment } from "../types/auth.types";

export type MfaEnrollmentState =
  | { readonly status: "idle" }
  | { readonly status: "enrolling" }
  | {
      readonly status: "ready";
      readonly enrollment: MfaEnrollment;
    }
  | {
      readonly status: "error";
      readonly message: string;
    };

export function useMfaEnrollment() {
  const { enrollMfa } = useAuth();

  const [state, setState] =
    useState<MfaEnrollmentState>({
      status: "idle",
    });

  const enrollmentLocked = useRef(false);

  async function startEnrollment(): Promise<void> {
    if (enrollmentLocked.current) {
      return;
    }

    enrollmentLocked.current = true;

    setState({
      status: "enrolling",
    });

    try {
      const enrollment = await enrollMfa();

      setState({
        status: "ready",
        enrollment,
      });
    } catch (error) {
      enrollmentLocked.current = false;

      setState({
        status: "error",
        message: getAuthErrorMessage(error),
      });
    }
  }

  return {
    state,
    startEnrollment,
  };
}