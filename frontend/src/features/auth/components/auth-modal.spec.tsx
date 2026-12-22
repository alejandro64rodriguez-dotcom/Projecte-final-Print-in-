// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { AuthModal } from "./auth-modal";
import { useAuth } from "../hooks/use-auth";

import type { AuthState } from "../context/auth.context";
import type { CurrentSessionResponse } from "../types/auth.types";

import content from "../content/auth-modal.json";
import forgotContent from "../content/forgot-password-form.json";

vi.mock("../hooks/use-auth", () => ({
  useAuth: vi.fn() }));

vi.mock("./login-form", () => ({
  LoginForm: () => <div>Login form</div> }));

vi.mock("./register-form", () => ({
  RegisterForm: () => <div>Register form</div> }));

vi.mock("./forgot-password-form", () => ({
  ForgotPasswordForm: () => <div>Forgot password form</div> }));

vi.mock("./mfa-flow", () => ({
  MfaFlow: ({currentSession}:{currentSession:CurrentSessionResponse}) => (
    <div>MFA flow: {currentSession.mfaRequirement}</div>) }));

const currentSession: CurrentSessionResponse = {
  user: {
    id: "user-id",
    email: "user@example.com",
    firstName: "John",
    lastName: "Doe",
    role: "user",
    emailVerified: true },
  mfaRequirement: "none",
  mfaFactors: [] };

const verificationSession: CurrentSessionResponse = {
  ...currentSession,
  mfaRequirement: "verification_required",
  mfaFactors: [{
    id: "550e8400-e29b-41d4-a716-446655440000",
    type: "totp",
    status: "verified",
    friendlyName: null }] };

const enrollmentSession: CurrentSessionResponse = {
  ...currentSession,
  mfaRequirement: "enrollment_required",
  mfaFactors: [] };

function mockAuthState(state:AuthState){
  vi.mocked(useAuth).mockReturnValue({
    state,
    login: vi.fn(),
    logout: vi.fn(),
    restoreSession: vi.fn(),
    getAccessToken: vi.fn(),
    enrollMfa: vi.fn(),
    challengeMfa: vi.fn(),
    verifyMfa: vi.fn() }); }

function openModal(){
  fireEvent.click(screen.getByRole("button", {name: content.trigger})); }

function openForgotPassword(){
  fireEvent.click(screen.getByRole("button", {name: forgotContent.link})); }

describe("AuthModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState({status: "anonymous"}); });

  afterEach(cleanup);

  it("should start with the modal closed", () => {
    render(<AuthModal />);

    expect(screen.queryByRole("dialog")).toBeNull(); });

  it("should open the login form", async () => {
    render(<AuthModal />);

    openModal();

    expect(await screen.findByRole("dialog", {name: content.loginTitle})).toBeInTheDocument();
    expect(screen.getByText("Login form")).toBeInTheDocument(); });

  it("should switch from login to registration", async () => {
    render(<AuthModal />);

    openModal();

    fireEvent.click(screen.getByRole("button", {name: content.switchToRegister}));

    expect(await screen.findByRole("dialog", {name: content.registerTitle})).toBeInTheDocument();
    expect(screen.getByText("Register form")).toBeInTheDocument();
    expect(screen.queryByText("Login form")).not.toBeInTheDocument(); });

  it("should switch back to login", async () => {
    render(<AuthModal />);

    openModal();

    fireEvent.click(screen.getByRole("button", {name: content.switchToRegister}));
    fireEvent.click(screen.getByRole("button", {name: content.switchToLogin}));

    expect(await screen.findByText("Login form")).toBeInTheDocument(); });

  it("should close the modal using the close button", async () => {
    render(<AuthModal />);

    openModal();

    fireEvent.click(screen.getByRole("button", {name: content.close}));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull(); }); });

  it("should close the modal when Escape is pressed", async () => {
    render(<AuthModal />);

    openModal();

    fireEvent.keyDown(document, {key: "Escape", code: "Escape"});

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull(); }); });

  it("should hide the authentication trigger while loading", () => {
    mockAuthState({status: "loading"});

    render(<AuthModal />);

    expect(screen.queryByRole("button", {name: content.trigger})).toBeNull(); });

  it("should close after successful authentication", async () => {
    const {rerender} = render(<AuthModal />);

    openModal();

    mockAuthState({
      status: "authenticated",
      currentSession });

    rerender(<AuthModal />);

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull(); });

    expect(screen.queryByRole("button", {name: content.trigger})).toBeNull(); });

  it("should keep the modal open when MFA verification is required", async () => {
    const {rerender} = render(<AuthModal />);

    openModal();

    mockAuthState({
      status: "mfa_required",
      currentSession: verificationSession });

    rerender(<AuthModal />);

    expect(await screen.findByRole("dialog", {name: content.mfaTitle})).toBeInTheDocument();
    expect(screen.getByText("MFA flow: verification_required")).toBeInTheDocument();
    expect(screen.queryByText("Login form")).not.toBeInTheDocument(); });

  it("should display the MFA enrollment flow when enrollment is required", async () => {
    const {rerender} = render(<AuthModal />);

    openModal();

    mockAuthState({
      status: "mfa_required",
      currentSession: enrollmentSession });

    rerender(<AuthModal />);

    expect(await screen.findByRole("dialog", {name: content.mfaTitle})).toBeInTheDocument();
    expect(screen.getByText("MFA flow: enrollment_required")).toBeInTheDocument();
    expect(screen.queryByText("Login form")).not.toBeInTheDocument(); });

  it("should close the modal after successful MFA verification", async () => {
    mockAuthState({
      status: "mfa_required",
      currentSession: verificationSession });

    const {rerender} = render(<AuthModal />);

    fireEvent.click(screen.getByRole("button", {name: content.mfaTrigger}));

    expect(await screen.findByText("MFA flow: verification_required")).toBeInTheDocument();

    mockAuthState({
      status: "authenticated",
      currentSession });

    rerender(<AuthModal />);

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull(); });

    expect(screen.queryByRole("button", {name: content.mfaTrigger})).toBeNull(); });

  it("should allow resuming a pending MFA verification", async () => {
    mockAuthState({
      status: "mfa_required",
      currentSession: verificationSession });

    render(<AuthModal />);

    fireEvent.click(screen.getByRole("button", {name: content.mfaTrigger}));

    expect(await screen.findByText("MFA flow: verification_required")).toBeInTheDocument(); });

  it("should open the forgot password form", async () => {
    render(<AuthModal />);

    openModal();
    openForgotPassword();

    expect(await screen.findByRole("dialog", {name: forgotContent.title})).toBeInTheDocument();
    expect(screen.getByText("Forgot password form")).toBeInTheDocument();
    expect(screen.queryByText("Login form")).not.toBeInTheDocument(); });

  it("should return from forgot password to login", async () => {
    render(<AuthModal />);

    openModal();
    openForgotPassword();

    fireEvent.click(screen.getByRole("button", {name: forgotContent.backToLogin}));

    expect(await screen.findByRole("dialog", {name: content.loginTitle})).toBeInTheDocument();
    expect(screen.getByText("Login form")).toBeInTheDocument();
    expect(screen.queryByText("Forgot password form")).not.toBeInTheDocument(); });

  it("should hide the forgot password link during registration", () => {
    render(<AuthModal />);

    openModal();

    fireEvent.click(screen.getByRole("button", {name: content.switchToRegister}));

    expect(screen.queryByRole("button", {name: forgotContent.link})).toBeNull(); });

  it("should reset to login after closing the forgot password form", async () => {
    render(<AuthModal />);

    openModal();
    openForgotPassword();

    fireEvent.click(screen.getByRole("button", {name: content.close}));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull(); });

    openModal();

    expect(await screen.findByText("Login form")).toBeInTheDocument();
    expect(screen.queryByText("Forgot password form")).not.toBeInTheDocument(); });

  it("should hide the forgot password link when MFA is required", async () => {
    const {rerender} = render(<AuthModal />);

    openModal();

    mockAuthState({
      status: "mfa_required",
      currentSession: verificationSession });

    rerender(<AuthModal />);

    expect(await screen.findByRole("dialog", {name: content.mfaTitle})).toBeInTheDocument();
    expect(screen.queryByRole("button", {name: forgotContent.link})).toBeNull(); }); });