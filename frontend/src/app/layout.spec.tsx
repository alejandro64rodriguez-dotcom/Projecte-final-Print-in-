import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import RootLayout from "./layout";

vi.mock("next/font/google", () => ({
  Geist: () => ({
    variable: "--font-geist-sans",
  }),
  Geist_Mono: () => ({
    variable: "--font-geist-mono",
  }),
}));

vi.mock("../features/auth/context/auth-provider", () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => (
    <div data-testid="auth-provider">{children}</div>
  ),
}));

describe("RootLayout", () => {
  it("wraps application children with AuthProvider", () => {
    const html = renderToStaticMarkup(
      <RootLayout>
        <span>Printin</span>
      </RootLayout>,
    );

    expect(html).toContain(
      '<div data-testid="auth-provider"><span>Printin</span></div>',
    );
  });
});