"use client";

import Image from "next/image";

import type { MfaEnrollment } from "../types/auth.types";

import content from "../content/mfa-enrollment.json";

interface MfaEnrollmentDetailsProps {
  readonly enrollment: MfaEnrollment;
}

function getQrImageSource(qrCode: string): string | null {
  const value = qrCode.trim();

  const svgPrefix =
    /^data:image\/svg\+xml(?:;charset=utf-8|;utf-8)?(?:;base64)?,/i;

  if (/^<svg(?:\s|>)/i.test(value)) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(value)}`;
  }

  if (svgPrefix.test(value)) {
    const payload = value.slice(value.indexOf(",") + 1);

    if (/^<svg(?:\s|>)/i.test(payload)) {
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(payload)}`;
    }

    return value;
  }

  return null;
}

export function MfaEnrollmentDetails({
  enrollment,
}: MfaEnrollmentDetailsProps) {
  const qrSource = getQrImageSource(
    enrollment.qrCode,
  );

  return (
    <section className="flex flex-col gap-5">
      <p className="text-sm">
        {content.instructions}
      </p>

      {qrSource ? (
        <Image
          src={qrSource}
          alt={content.qrAlt}
          width={220}
          height={220}
          unoptimized
          className="mx-auto rounded-lg bg-white p-2"
        />
      ) : (
        <p role="status" className="text-sm">
          {content.qrUnavailable}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">
          {content.manualSetup}
        </p>

        <code className="break-all rounded-lg border p-3 text-center select-all">
          {enrollment.secret}
        </code>
      </div>

      <p className="text-sm font-medium text-red-600">
        {content.securityWarning}
      </p>
    </section>
  );
}