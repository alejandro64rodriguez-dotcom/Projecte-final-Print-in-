import type { Metadata } from "next";
import Link from "next/link";

import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";

import content from "@/features/auth/content/reset-password-form.json";

export const instant = false;

export const metadata: Metadata = {
  title: content.title,
  robots: {
    index: false,
    follow: false,
  },
  referrer: "no-referrer",
};

interface ResetPasswordPageProps {
  readonly searchParams: Promise<{
    token_hash?: string | string[];
    type?: string | string[];
  }>;
}

export default async function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
  const params = await searchParams;

  const tokenHash =
    params.type === "recovery" &&
    typeof params.token_hash === "string"
      ? params.token_hash
      : "";

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <section className="w-full max-w-md rounded-2xl bg-white p-8 text-zinc-900 shadow-xl">
        <h1 className="mb-6 text-2xl font-bold">
          {content.title}
        </h1>

        <ResetPasswordForm
          key={tokenHash}
          tokenHash={tokenHash}
        />

        <Link
          href="/"
          className="mt-6 block text-center text-sm font-medium underline"
        >
          {content.backToHome}
        </Link>
      </section>
    </main>
  );
}