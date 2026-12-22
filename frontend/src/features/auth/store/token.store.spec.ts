import { beforeEach, describe, expect, it } from "vitest";

import {
  createTokenStore,
  type TokenStore,
} from "./token.store";

import type { AuthSession } from "../types/auth.types";

describe("TokenStore", () => {
  let store: TokenStore;

  const session: AuthSession = {
    accessToken: "test-access-token",
    expiresAt: 1800000000,
  };

  beforeEach(() => {
    store = createTokenStore();
  });

  it("should start without a session", () => {
    expect(store.getSession()).toBeNull();
  });

  it("should start without an access token", () => {
    expect(store.getAccessToken()).toBeNull();
  });

  it("should store an authenticated session", () => {
    store.setSession(session);

    expect(store.getSession()).toEqual(session);
  });

  it("should return the stored access token", () => {
    store.setSession(session);

    expect(store.getAccessToken()).toBe(
      session.accessToken,
    );
  });

  it("should replace the previous session", () => {
    store.setSession(session);

    const newSession: AuthSession = {
      accessToken: "new-access-token",
      expiresAt: 1800003600,
    };

    store.setSession(newSession);

    expect(store.getSession()).toEqual(newSession);

    expect(store.getAccessToken()).toBe(
      newSession.accessToken,
    );
  });

  it("should clear the authenticated session", () => {
    store.setSession(session);

    store.clear();

    expect(store.getSession()).toBeNull();
    expect(store.getAccessToken()).toBeNull();
  });

  it("should allow clearing an empty store", () => {
    expect(() => store.clear()).not.toThrow();
  });

  it("should create independent token stores", () => {
    const anotherStore = createTokenStore();

    store.setSession(session);

    expect(anotherStore.getSession()).toBeNull();
    expect(anotherStore.getAccessToken()).toBeNull();
  });

  it("should not retain a reference to the original session", () => {
    const mutableSession = {
      ...session,
    };

    store.setSession(mutableSession);

    mutableSession.accessToken = "modified-token";

    expect(store.getAccessToken()).toBe(
      session.accessToken,
    );
  });

  it("should protect the stored session from modifications", () => {
    store.setSession(session);

    expect(
      Object.isFrozen(store.getSession()),
    ).toBe(true);
  });

  it("should not store unexpected session properties", () => {
    const extendedSession = {
      ...session,
      refreshToken: "unexpected-refresh-token",
    };

    store.setSession(extendedSession);

    expect(
      store.getSession(),
    ).not.toHaveProperty("refreshToken");

    expect(store.getSession()).toEqual(session);
  });
});