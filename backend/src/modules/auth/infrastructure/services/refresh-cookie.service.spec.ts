import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { ConfigService } from '@nestjs/config';
import { RefreshCookieService } from './refresh-cookie.service.js';

describe('RefreshCookieService', () => {
  let service: RefreshCookieService;

  const cookieName = 'printin_refresh';
  const refreshToken = 'test-refresh-token';

  const sessionId = '550e8400-e29b-41d4-a716-446655440000';
  const anotherSessionId =
    '550e8400-e29b-41d4-a716-446655440001';

  const now = 1800000000000;
  const thirtyDays = 30 * 24 * 60 * 60 * 1000;

  const response = {
    cookie: vi.fn(),
    clearCookie: vi.fn(),
  };

  const defaultOptions = {
    httpOnly: true,
    secure: false,
    sameSite: 'strict',
    path: '/auth',
  };

  function createAccessToken(id: string): string {
    const payload = Buffer.from(
      JSON.stringify({ session_id: id }),
    ).toString('base64url');

    return `header.${payload}.signature`;
  }

  const session = {
    accessToken: createAccessToken(sessionId),
    refreshToken,
    expiresAt: 1800003600,
  };

  const cookiePayload = {
    sessionId,
    refreshToken,
    rememberUntil: null,
  };

  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(now);

    service = new RefreshCookieService(
      new ConfigService({
        NODE_ENV: 'development',
      }),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should create a session cookie by default', () => {
    service.issue(response, session);

    expect(response.cookie).toHaveBeenCalledWith(
      cookieName,
      JSON.stringify(cookiePayload),
      {
        ...defaultOptions,
        signed: true,
      },
    );
  });

  it('should create a persistent cookie for thirty days', () => {
    service.issue(response, session, true);

    expect(response.cookie).toHaveBeenCalledWith(
      cookieName,
      JSON.stringify({
        ...cookiePayload,
        rememberUntil: now + thirtyDays,
      }),
      {
        ...defaultOptions,
        signed: true,
        maxAge: thirtyDays,
      },
    );
  });

  it('should use secure cookies in production', () => {
    const productionService = new RefreshCookieService(
      new ConfigService({
        NODE_ENV: 'production',
      }),
    );

    productionService.issue(response, session);

    expect(response.cookie).toHaveBeenCalledWith(
      '__Secure-printin_refresh',
      expect.any(String),
      {
        ...defaultOptions,
        secure: true,
        signed: true,
      },
    );
  });

  it('should read a valid signed session cookie', () => {
    expect(
      service.read({
        signedCookies: {
          [cookieName]: JSON.stringify(cookiePayload),
        },
      }),
    ).toEqual(cookiePayload);
  });

  it('should read a valid persistent cookie', () => {
    const payload = {
      ...cookiePayload,
      rememberUntil: now + thirtyDays,
    };

    expect(
      service.read({
        signedCookies: {
          [cookieName]: JSON.stringify(payload),
        },
      }),
    ).toEqual(payload);
  });

  it('should return null when the cookie is missing', () => {
    expect(
      service.read({ signedCookies: {} }),
    ).toBeNull();
  });

  it('should reject a cookie with an invalid signature', () => {
    expect(
      service.read({
        signedCookies: {
          [cookieName]: false,
        },
      }),
    ).toBeNull();
  });

  it.each([
    '',
    'invalid-json',
    '{}',
    'null',
    JSON.stringify({
      ...cookiePayload,
      refreshToken: '',
    }),
    JSON.stringify({
      ...cookiePayload,
      rememberUntil: 'invalid',
    }),
    JSON.stringify({
      ...cookiePayload,
      sessionId: 'invalid-id',
    }),
    JSON.stringify({
      refreshToken,
      rememberUntil: null,
    }),
  ])('should reject an invalid cookie payload: %s', (value) => {
    expect(
      service.read({
        signedCookies: {
          [cookieName]: value,
        },
      }),
    ).toBeNull();
  });

  it('should reject an expired persistent cookie', () => {
    expect(
      service.read({
        signedCookies: {
          [cookieName]: JSON.stringify({
            ...cookiePayload,
            rememberUntil: now - 1000,
          }),
        },
      }),
    ).toBeNull();
  });

  it('should rotate a session cookie', () => {
    service.rotate(
      response,
      {
        ...session,
        refreshToken: 'new-refresh-token',
      },
      cookiePayload,
    );

    expect(response.cookie).toHaveBeenCalledWith(
      cookieName,
      JSON.stringify({
        ...cookiePayload,
        refreshToken: 'new-refresh-token',
      }),
      {
        ...defaultOptions,
        signed: true,
      },
    );
  });

  it('should rotate without extending the original expiration', () => {
    const oneDay = 24 * 60 * 60 * 1000;

    const previous = {
      ...cookiePayload,
      rememberUntil: now + oneDay,
    };

    service.rotate(
      response,
      {
        ...session,
        refreshToken: 'new-refresh-token',
      },
      previous,
    );

    expect(response.cookie).toHaveBeenCalledWith(
      cookieName,
      JSON.stringify({
        ...previous,
        refreshToken: 'new-refresh-token',
      }),
      {
        ...defaultOptions,
        signed: true,
        maxAge: oneDay,
      },
    );
  });

  it('should reject rotation of an expired cookie', () => {
    expect(() =>
      service.rotate(response, session, {
        ...cookiePayload,
        rememberUntil: now - 1000,
      }),
    ).toThrow('SESSION_EXPIRED');

    expect(response.cookie).not.toHaveBeenCalled();
  });

  it('should reject rotation from another session', () => {
    expect(() =>
      service.rotate(
        response,
        {
          ...session,
          accessToken: createAccessToken(anotherSessionId),
          refreshToken: 'another-refresh-token',
        },
        cookiePayload,
      ),
    ).toThrow('INVALID_ACCESS_TOKEN');

    expect(response.cookie).not.toHaveBeenCalled();
  });

  it('should accept a matching session identifier', () => {
    expect(() =>
      service.assertSameSession(
        session.accessToken,
        cookiePayload,
      ),
    ).not.toThrow();
  });

  it('should reject a different session identifier', () => {
    expect(() =>
      service.assertSameSession(
        createAccessToken(anotherSessionId),
        cookiePayload,
      ),
    ).toThrow('INVALID_ACCESS_TOKEN');
  });

  it.each([
    '',
    'invalid-token',
    'header.invalid-payload.signature',
    createAccessToken('invalid-id'),
  ])('should reject invalid access token payloads: %s', (accessToken) => {
    expect(() =>
      service.issue(response, {
        ...session,
        accessToken,
      }),
    ).toThrow('INVALID_ACCESS_TOKEN');

    expect(response.cookie).not.toHaveBeenCalled();
  });

  it('should reject tokens without a session identifier', () => {
    const payload = Buffer.from(
      JSON.stringify({ sub: 'user-id' }),
    ).toString('base64url');

    expect(() =>
      service.issue(response, {
        ...session,
        accessToken: `header.${payload}.signature`,
      }),
    ).toThrow('INVALID_ACCESS_TOKEN');
  });

  it('should clear the refresh cookie', () => {
    service.clear(response);

    expect(response.clearCookie).toHaveBeenCalledWith(
      cookieName,
      defaultOptions,
    );
  });

  it('should clear the secure cookie in production', () => {
    const productionService = new RefreshCookieService(
      new ConfigService({
        NODE_ENV: 'production',
      }),
    );

    productionService.clear(response);

    expect(response.clearCookie).toHaveBeenCalledWith(
      '__Secure-printin_refresh',
      {
        ...defaultOptions,
        secure: true,
      },
    );
  });
});