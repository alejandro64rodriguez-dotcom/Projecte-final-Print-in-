// @vitest-environment jsdom

import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  cleanup,
  render,
  screen,
} from "@testing-library/react";

import ResetPasswordPage, {
  metadata,
  instant,
} from "./page";

import content from "@/features/auth/content/reset-password-form.json";

vi.mock(
  "@/features/auth/components/reset-password-form",
  () => ({
    ResetPasswordForm: ({
      tokenHash,
    }: {
      tokenHash: string;
    }) => (
      <div
        data-testid="reset-password-form"
        data-token-hash={tokenHash}
      />
    ),
  }),
);

describe("ResetPasswordPage", () => {
  afterEach(cleanup);

  it("should render the page title", async () => {
    render(
      await ResetPasswordPage({
        searchParams: Promise.resolve({
          token_hash: "valid-token",
          type: "recovery",
        }),
      }),
    );

    expect(
      screen.getByRole("heading", {
        name: content.title,
      }),
    ).toBeDefined();
  });

  it("should pass the recovery token to the form", async () => {
    render(
      await ResetPasswordPage({
        searchParams: Promise.resolve({
          token_hash: "valid-token",
          type: "recovery",
        }),
      }),
    );

    expect(
      screen
        .getByTestId("reset-password-form")
        .getAttribute("data-token-hash"),
    ).toBe("valid-token");
  });

  it("should handle a missing recovery token", async () => {
    render(
      await ResetPasswordPage({
        searchParams: Promise.resolve({
          type: "recovery",
        }),
      }),
    );

    expect(
      screen
        .getByTestId("reset-password-form")
        .getAttribute("data-token-hash"),
    ).toBe("");
  });

  it("should reject multiple recovery tokens", async () => {
    render(
      await ResetPasswordPage({
        searchParams: Promise.resolve({
          token_hash: ["token-one", "token-two"],
          type: "recovery",
        }),
      }),
    );

    expect(
      screen
        .getByTestId("reset-password-form")
        .getAttribute("data-token-hash"),
    ).toBe("");
  });

  it("should reject an incorrect token type", async () => {
    render(
      await ResetPasswordPage({
        searchParams: Promise.resolve({
          token_hash: "valid-token",
          type: "signup",
        }),
      }),
    );

    expect(
      screen
        .getByTestId("reset-password-form")
        .getAttribute("data-token-hash"),
    ).toBe("");
  });

  it("should provide a link to the home page", async () => {
    render(
      await ResetPasswordPage({
        searchParams: Promise.resolve({}),
      }),
    );

    expect(
      screen
        .getByRole("link", {
          name: content.backToHome,
        })
        .getAttribute("href"),
    ).toBe("/");
  });

  it("should discourage search engine indexing", () => {
    expect(metadata.robots).toEqual({
      index: false,
      follow: false,
    });
  });

  it("should prevent sending the recovery URL as a referrer", () => {
    expect(metadata.referrer).toBe("no-referrer");
  });

  it("should allow the route to wait for runtime data", () => {
    expect(instant).toBe(false);
  });
});