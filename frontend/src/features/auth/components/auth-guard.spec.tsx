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

import { AuthGuard } from "./auth-guard";
import { useAuth } from "../hooks/use-auth";

import type { AuthState } from "../context/auth.context";

import type {
  CurrentSessionResponse,
  UserRole,
} from "../types/auth.types";

vi.mock("../hooks/use-auth", () => ({
  useAuth: vi.fn(),
}));

const currentSession: CurrentSessionResponse = {
  user: {
    id: "user-id",
    email: "user@example.com",
    firstName: "John",
    lastName: "Doe",
    role: "user",
    emailVerified: true,
  },
  mfaRequirement: "none",
  mfaFactors: [],
};

const adminSession: CurrentSessionResponse = {
  ...currentSession,
  user: {
    ...currentSession.user,
    role: "admin",
  },
};

function mockAuthState(state: AuthState) {
  vi.mocked(useAuth).mockReturnValue({
    state,
    login: vi.fn(),
    logout: vi.fn(),
    restoreSession: vi.fn(),
    getAccessToken: vi.fn(),
    enrollMfa: vi.fn(),
    challengeMfa: vi.fn(),
    verifyMfa: vi.fn(),
  });
}

function renderGuard(
  state: AuthState,
  allowedRoles?: readonly UserRole[],
) {
  mockAuthState(state);

  return render(
    <AuthGuard allowedRoles={allowedRoles}>
      <div>Protected content</div>
    </AuthGuard>,
  );
}

describe("AuthGuard", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("should hide protected content while loading", () => {
    renderGuard({ status: "loading" });

    expect(
      screen.queryByText("Protected content"),
    ).toBeNull();

    expect(
      screen.getByText("Comprobando sesión..."),
    ).toBeDefined();
  });

  it("should prevent access for anonymous users", () => {
    renderGuard({ status: "anonymous" });

    expect(
      screen.queryByText("Protected content"),
    ).toBeNull();

    expect(
      screen.getByText("Debes iniciar sesión."),
    ).toBeDefined();
  });

  it.each([
    "enrollment_required",
    "verification_required",
  ] as const)(
    "should prevent access when MFA is %s",
    (mfaRequirement) => {
      renderGuard({
        status: "mfa_required",
        currentSession: {
          ...currentSession,
          mfaRequirement,
        },
      });

      expect(
        screen.queryByText("Protected content"),
      ).toBeNull();

      expect(
        screen.getByText(
          "Debes completar la autenticación multifactor.",
        ),
      ).toBeDefined();
    },
  );

  it("should prevent access when session restoration fails", () => {
    renderGuard({
      status: "error",
      error: new Error("Network error"),
    });

    expect(
      screen.queryByText("Protected content"),
    ).toBeNull();

    expect(
      screen.getByText(
        "No se ha podido comprobar tu sesión.",
      ),
    ).toBeDefined();
  });

  it("should allow an authenticated user", () => {
    renderGuard({
      status: "authenticated",
      currentSession,
    });

    expect(
      screen.getByText("Protected content"),
    ).toBeDefined();
  });

  it("should allow an authenticated administrator", () => {
    renderGuard(
      {
        status: "authenticated",
        currentSession: adminSession,
      },
      ["admin"],
    );

    expect(
      screen.getByText("Protected content"),
    ).toBeDefined();
  });

  it("should reject users without the required role", () => {
    renderGuard(
      {
        status: "authenticated",
        currentSession,
      },
      ["admin"],
    );

    expect(
      screen.queryByText("Protected content"),
    ).toBeNull();

    expect(
      screen.getByText(
        "No tienes permisos para acceder.",
      ),
    ).toBeDefined();
  });

  it("should allow either role when both are permitted", () => {
    renderGuard(
      {
        status: "authenticated",
        currentSession: adminSession,
      },
      ["user", "admin"],
    );

    expect(
      screen.getByText("Protected content"),
    ).toBeDefined();
  });

  it("should hide protected content after logout", () => {
    const { rerender } = renderGuard({
      status: "authenticated",
      currentSession,
    });

    expect(
      screen.getByText("Protected content"),
    ).toBeDefined();

    mockAuthState({ status: "anonymous" });

    rerender(
      <AuthGuard>
        <div>Protected content</div>
      </AuthGuard>,
    );

    expect(
      screen.queryByText("Protected content"),
    ).toBeNull();
  });
});