import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createAuthTestContext } from './helpers/auth-app.helper.js';
import {
  csrfHeaders,
  session,
  sessionResponse,
  refreshToken,
  accessToken,
  sessionId,
  cookieName,
} from './helpers/auth-fixtures.js';
import {
  getSetCookie,
  getCookiePair,
} from './helpers/auth-cookie.helper.js';
import { AuthDomainError } from '../../src/modules/auth/domain/errors/auth-domain.error.js';

describe('Auth session HTTP integration', () => {
  const {
    getHttpServer,
    loginCookie,
    refreshSession,
    logout,
  } = createAuthTestContext();

  describe('POST /auth/refresh', () => {
    it('should refresh a session using the signed cookie', async () => {
      const cookie = await loginCookie();

      await request(getHttpServer())
        .post('/auth/refresh')
        .set(csrfHeaders)
        .set('Cookie', cookie)
        .expect(200)
        .expect('Cache-Control', 'no-store')
        .expect(sessionResponse);

      expect(refreshSession)
        .toHaveBeenCalledExactlyOnceWith(refreshToken);
    });

    it('should rotate the refresh cookie', async () => {
      const cookie = await loginCookie();

      refreshSession.mockResolvedValueOnce({
        ...session,
        refreshToken: 'rotated-refresh-token',
      });

      const response = await request(getHttpServer())
        .post('/auth/refresh')
        .set(csrfHeaders)
        .set('Cookie', cookie)
        .expect(200)
        .expect(sessionResponse);

      const rotatedCookie = getCookiePair(
        getSetCookie(response.headers['set-cookie']),
      );

      expect(rotatedCookie).not.toBe(cookie);

      await request(getHttpServer())
        .post('/auth/refresh')
        .set(csrfHeaders)
        .set('Cookie', rotatedCookie)
        .expect(200);

      expect(refreshSession).toHaveBeenLastCalledWith(
        'rotated-refresh-token',
      );
    });

    it('should reject requests without a cookie', async () => {
      await request(getHttpServer())
        .post('/auth/refresh')
        .set(csrfHeaders)
        .expect(401);

      expect(refreshSession).not.toHaveBeenCalled();
    });

    it('should reject refresh tokens provided only in the body', async () => {
      await request(getHttpServer())
        .post('/auth/refresh')
        .set(csrfHeaders)
        .send({ refreshToken })
        .expect(401);

      expect(refreshSession).not.toHaveBeenCalled();
    });

    it('should use the cookie instead of a body token', async () => {
      const cookie = await loginCookie();

      await request(getHttpServer())
        .post('/auth/refresh')
        .set(csrfHeaders)
        .set('Cookie', cookie)
        .send({ refreshToken: 'unexpected-token' })
        .expect(200);

      expect(refreshSession)
        .toHaveBeenCalledExactlyOnceWith(refreshToken);
    });

    it('should reject tampered cookies', async () => {
      const cookie = await loginCookie();

      await request(getHttpServer())
        .post('/auth/refresh')
        .set(csrfHeaders)
        .set('Cookie', `${cookie}x`)
        .expect(401);

      expect(refreshSession).not.toHaveBeenCalled();
    });

    it('should reject unsigned cookies', async () => {
      const payload = encodeURIComponent(
        JSON.stringify({
          sessionId,
          refreshToken,
          rememberUntil: null,
        }),
      );

      await request(getHttpServer())
        .post('/auth/refresh')
        .set(csrfHeaders)
        .set('Cookie', `${cookieName}=${payload}`)
        .expect(401);

      expect(refreshSession).not.toHaveBeenCalled();
    });

    it('should clear the cookie when the refresh token is invalid', async () => {
      const cookie = await loginCookie();

      refreshSession.mockRejectedValueOnce(
        new AuthDomainError('INVALID_REFRESH_TOKEN'),
      );

      const response = await request(getHttpServer())
        .post('/auth/refresh')
        .set(csrfHeaders)
        .set('Cookie', cookie)
        .expect(401)
        .expect({
          statusCode: 401,
          code: 'INVALID_REFRESH_TOKEN',
        });

      const clearedCookie = getSetCookie(
        response.headers['set-cookie'],
      );

      expect(clearedCookie).toMatch(/^printin_refresh=;/);
      expect(clearedCookie).toContain('Path=/auth');
      expect(clearedCookie).toContain('Expires=');
    });
  });

  describe('POST /auth/logout', () => {
    it('should revoke the session associated with the cookie', async () => {
      const cookie = await loginCookie();

      const response = await request(getHttpServer())
        .post('/auth/logout')
        .set(csrfHeaders)
        .set('Cookie', cookie)
        .expect(204);

      expect(refreshSession)
        .toHaveBeenCalledExactlyOnceWith(refreshToken);

      expect(logout)
        .toHaveBeenCalledExactlyOnceWith(accessToken);

      const clearedCookie = getSetCookie(
        response.headers['set-cookie'],
      );

      expect(clearedCookie).toMatch(/^printin_refresh=;/);
      expect(clearedCookie).toContain('Path=/auth');
      expect(clearedCookie).toContain('Expires=');
    });

    it('should allow logout without an active cookie', async () => {
      await request(getHttpServer())
        .post('/auth/logout')
        .set(csrfHeaders)
        .expect(204);

      expect(refreshSession).not.toHaveBeenCalled();
      expect(logout).not.toHaveBeenCalled();
    });

    it('should allow logout when the session is already revoked', async () => {
      const cookie = await loginCookie();

      refreshSession.mockRejectedValueOnce(
        new AuthDomainError('SESSION_REVOKED'),
      );

      const response = await request(getHttpServer())
        .post('/auth/logout')
        .set(csrfHeaders)
        .set('Cookie', cookie)
        .expect(204);

      expect(logout).not.toHaveBeenCalled();

      expect(
        getSetCookie(response.headers['set-cookie']),
      ).toMatch(/^printin_refresh=;/);
    });

    it('should remove the cookie if remote logout fails', async () => {
      const cookie = await loginCookie();

      logout.mockRejectedValueOnce(
        new Error('Network error'),
      );

      const response = await request(getHttpServer())
        .post('/auth/logout')
        .set(csrfHeaders)
        .set('Cookie', cookie)
        .expect(500);

      expect(
        getSetCookie(response.headers['set-cookie']),
      ).toMatch(/^printin_refresh=;/);
    });
  });
});
