import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import ProfileLayout from "./profile/layout";
import AdminLayout from "./admin/layout";

import { useAuth } from "../features/auth/hooks/use-auth";

import type { AuthState } from "../features/auth/context/auth.context";

import type { UserRole } from "../features/auth/types/auth.types";

vi.mock("../features/auth/hooks/use-auth", () => ({
  useAuth: vi.fn(),
}));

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

function authenticate(role: UserRole) {
  mockAuthState({
    status: "authenticated",
    currentSession: {
      user: {
        id: "user-id",
        email: "user@example.com",
        firstName: "John",
        lastName: "Doe",
        role,
        emailVerified: true,
      },
      mfaRequirement: "none",
      mfaFactors: [],
    },
  });
}

describe("Protected layouts", () => {
  it.each(["user", "admin"] as const)(
    "should allow %s to access the profile",
    (role) => {
      authenticate(role);

      const html = renderToStaticMarkup(
        <ProfileLayout>
          <span>Profile content</span>
        </ProfileLayout>,
      );

      expect(html).toContain("Profile content");
    },
  );

  it("should prevent anonymous users from accessing the profile", () => {
    mockAuthState({ status: "anonymous" });

    const html = renderToStaticMarkup(
      <ProfileLayout>
        <span>Profile content</span>
      </ProfileLayout>,
    );

    expect(html).not.toContain("Profile content");
  });

  it("should allow administrators to access the admin area", () => {
    authenticate("admin");

    const html = renderToStaticMarkup(
      <AdminLayout>
        <span>Admin content</span>
      </AdminLayout>,
    );

    expect(html).toContain("Admin content");
  });

  it("should prevent regular users from accessing the admin area", () => {
    authenticate("user");

    const html = renderToStaticMarkup(
      <AdminLayout>
        <span>Admin content</span>
      </AdminLayout>,
    );

    expect(html).not.toContain("Admin content");
  });

  it("should prevent anonymous users from accessing the admin area", () => {
    mockAuthState({ status: "anonymous" });

    const html = renderToStaticMarkup(
      <AdminLayout>
        <span>Admin content</span>
      </AdminLayout>,
    );

    expect(html).not.toContain("Admin content");
  });
});