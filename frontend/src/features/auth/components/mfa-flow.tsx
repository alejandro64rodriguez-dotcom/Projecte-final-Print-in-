"use client";

import { useMfaEnrollment } from "../hooks/use-mfa-enrollment";
import { MfaEnrollmentDetails } from "./mfa-enrollment-details";
import { MfaVerificationForm } from "./mfa-verification-form";

import type { CurrentSessionResponse } from "../types/auth.types";

import content from "../content/mfa-flow.json";

interface MfaFlowProps {
  readonly currentSession: CurrentSessionResponse; }

export function MfaFlow({currentSession}:MfaFlowProps){
  const {state, startEnrollment} = useMfaEnrollment();

  if (currentSession.mfaRequirement === "none") {
    return null; }

  if (currentSession.mfaRequirement === "verification_required") {
    const factor = currentSession.mfaFactors.find((factor) => factor.type === "totp" && factor.status === "verified");

    if (!factor) {
      return <p role="alert" className="text-sm text-red-600">{content.factorNotFound}</p>; }

    return <MfaVerificationForm key={factor.id} factorId={factor.id} />; }

  if (state.status === "ready") {
    return (
      <section className="flex flex-col gap-6">
        <MfaEnrollmentDetails enrollment={state.enrollment} />
        <MfaVerificationForm key={state.enrollment.factorId} factorId={state.enrollment.factorId} />
      </section>); }

  const isEnrolling = state.status === "enrolling";

  return (
    <section className="flex flex-col gap-4" aria-busy={isEnrolling}>
      <p className="text-sm">{content.enrollmentInstructions}</p>

      {state.status === "error" && (
        <p role="alert" className="text-sm text-red-600">{state.message}</p>)}

      <button
        type="button"
        onClick={() => void startEnrollment()}
        disabled={isEnrolling}
        className="rounded-lg bg-zinc-900 px-4 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
        {isEnrolling ? content.enrolling : state.status === "error" ? content.retryEnrollment : content.startEnrollment}
      </button>
    </section>); }