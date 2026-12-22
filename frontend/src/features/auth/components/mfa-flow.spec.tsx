// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { MfaFlow } from "./mfa-flow";
import { useMfaEnrollment } from "../hooks/use-mfa-enrollment";
import type { MfaEnrollmentState } from "../hooks/use-mfa-enrollment";
import type { CurrentSessionResponse, MfaEnrollment } from "../types/auth.types";

import content from "../content/mfa-flow.json";

vi.mock("../hooks/use-mfa-enrollment", () => ({
  useMfaEnrollment: vi.fn() }));

vi.mock("./mfa-enrollment-details", () => ({
  MfaEnrollmentDetails: ({enrollment}: {enrollment:MfaEnrollment}) => (
    <div>Enrollment: {enrollment.factorId}</div>) }));

vi.mock("./mfa-verification-form", () => ({
  MfaVerificationForm: ({factorId}: {factorId:string}) => (
    <div>Verification: {factorId}</div>) }));

const startEnrollment = vi.fn<() => Promise<void>>();

const factorId = "550e8400-e29b-41d4-a716-446655440000";

const enrollment: MfaEnrollment = {
  factorId,
  qrCode: "qr-code",
  secret: "test-secret",
  uri: "otpauth://totp/test" };

const currentSession: CurrentSessionResponse = {
  user: {
    id: "user-id",
    email: "user@example.com",
    firstName: "John",
    lastName: "Doe",
    role: "admin",
    emailVerified: true },
  mfaRequirement: "enrollment_required",
  mfaFactors: [] };

function mockEnrollmentState(state:MfaEnrollmentState){
  vi.mocked(useMfaEnrollment).mockReturnValue({
    state,
    startEnrollment }); }

describe("MfaFlow", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    startEnrollment.mockResolvedValue(undefined);
    mockEnrollmentState({status: "idle"}); });

  afterEach(cleanup);

  it("should display the enrollment button when enrollment is required", () => {
    render(<MfaFlow currentSession={currentSession} />);

    expect(screen.getByRole("button", {name: content.startEnrollment})).toBeInTheDocument(); });

  it("should start enrollment when the user clicks the button", () => {
    render(<MfaFlow currentSession={currentSession} />);

    fireEvent.click(screen.getByRole("button", {name: content.startEnrollment}));

    expect(startEnrollment).toHaveBeenCalledTimes(1); });

  it("should disable the enrollment button while enrollment is pending", () => {
    mockEnrollmentState({status: "enrolling"});

    render(<MfaFlow currentSession={currentSession} />);

    const button = screen.getByRole("button", {name: content.enrolling});

    expect(button).toBeDisabled();

    fireEvent.click(button);

    expect(startEnrollment).not.toHaveBeenCalled(); });

  it("should display enrollment details and verification when enrollment is ready", () => {
    mockEnrollmentState({status: "ready", enrollment});

    render(<MfaFlow currentSession={currentSession} />);

    expect(screen.getByText(`Enrollment: ${factorId}`)).toBeInTheDocument();
    expect(screen.getByText(`Verification: ${factorId}`)).toBeInTheDocument(); });

  it("should display an enrollment error and allow retrying", () => {
    mockEnrollmentState({
      status: "error",
      message: "No se ha podido configurar MFA" });

    render(<MfaFlow currentSession={currentSession} />);

    expect(screen.getByRole("alert")).toHaveTextContent("No se ha podido configurar MFA");

    fireEvent.click(screen.getByRole("button", {name: content.retryEnrollment}));

    expect(startEnrollment).toHaveBeenCalledTimes(1); });

  it("should display verification for an existing verified factor", () => {
    render(<MfaFlow currentSession={{
      ...currentSession,
      mfaRequirement: "verification_required",
      mfaFactors: [{
        id: factorId,
        type: "totp",
        status: "verified",
        friendlyName: null }] }} />);

    expect(screen.getByText(`Verification: ${factorId}`)).toBeInTheDocument();
    expect(screen.queryByRole("button", {name: content.startEnrollment})).not.toBeInTheDocument();
    expect(startEnrollment).not.toHaveBeenCalled(); });

  it("should display an error when no verified factor is available", () => {
    render(<MfaFlow currentSession={{
      ...currentSession,
      mfaRequirement: "verification_required",
      mfaFactors: [{
        id: factorId,
        type: "totp",
        status: "unverified",
        friendlyName: null }] }} />);

    expect(screen.getByRole("alert")).toHaveTextContent(content.factorNotFound);
    expect(screen.queryByText(`Verification: ${factorId}`)).not.toBeInTheDocument(); });

  it("should render nothing when MFA is not required", () => {
    const {container} = render(<MfaFlow currentSession={{
      ...currentSession,
      mfaRequirement: "none" }} />);

    expect(container).toBeEmptyDOMElement(); }); });