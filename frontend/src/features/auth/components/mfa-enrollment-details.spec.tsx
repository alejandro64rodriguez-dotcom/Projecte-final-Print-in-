// @vitest-environment jsdom

import {
  afterEach,
  describe,
  expect,
  it,
} from "vitest";

import {
  cleanup,
  render,
  screen,
} from "@testing-library/react";

import { MfaEnrollmentDetails } from "./mfa-enrollment-details";

import type { MfaEnrollment } from "../types/auth.types";

import content from "../content/mfa-enrollment.json";

const svg = '<svg xmlns="http://www.w3.org/2000/svg"></svg>';

const enrollment: MfaEnrollment = {
  factorId: "550e8400-e29b-41d4-a716-446655440000",
  qrCode: svg,
  secret: "TESTSECRET123",
  uri: "otpauth://totp/test",
};

describe("MfaEnrollmentDetails", () => {
  afterEach(cleanup);

  it("should display the setup instructions", () => {
    render(
      <MfaEnrollmentDetails enrollment={enrollment} />,
    );

    expect(
      screen.getByText(content.instructions),
    ).toBeDefined();
  });

  it("should display a raw SVG QR code as an image", () => {
    render(
      <MfaEnrollmentDetails enrollment={enrollment} />,
    );

    const image = screen.getByRole("img", {
      name: content.qrAlt,
    });

    expect(image.getAttribute("src")).toBe(
      `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    );
  });

  it("should support an SVG data URL", () => {
    const qrCode =
      `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

    render(
      <MfaEnrollmentDetails
        enrollment={{
          ...enrollment,
          qrCode,
        }}
      />,
    );

    expect(
      screen
        .getByRole("img", {
          name: content.qrAlt,
        })
        .getAttribute("src"),
    ).toBe(qrCode);
  });

  it("should display the manual setup secret", () => {
    render(
      <MfaEnrollmentDetails enrollment={enrollment} />,
    );

    expect(
      screen.getByText(content.manualSetup),
    ).toBeDefined();

    expect(
      screen.getByText(enrollment.secret),
    ).toBeDefined();
  });

  it("should reject external QR image URLs", () => {
    render(
      <MfaEnrollmentDetails
        enrollment={{
          ...enrollment,
          qrCode: "https://example.com/qr.svg",
        }}
      />,
    );

    expect(
      screen.queryByRole("img"),
    ).toBeNull();

    expect(
      screen.getByText(content.qrUnavailable),
    ).toBeDefined();

    expect(
      screen.getByText(enrollment.secret),
    ).toBeDefined();
  });

  it("should display manual setup when the QR code is unavailable", () => {
    render(
      <MfaEnrollmentDetails
        enrollment={{
          ...enrollment,
          qrCode: "",
        }}
      />,
    );

    expect(
      screen.queryByRole("img"),
    ).toBeNull();

    expect(
      screen.getByText(enrollment.secret),
    ).toBeDefined();
  });

  it("should display a warning about sharing the secret", () => {
    render(
      <MfaEnrollmentDetails enrollment={enrollment} />,
    );

    expect(
      screen.getByText(content.securityWarning),
    ).toBeDefined();
  });
});