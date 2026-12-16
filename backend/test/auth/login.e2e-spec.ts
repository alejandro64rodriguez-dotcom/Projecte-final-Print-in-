import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createAuthTestContext } from './helpers/auth-app.helper.js';
import {
  csrfHeaders,
  email,
  password,
  loginResponse,
  loginResult,
  refreshToken,
} from './helpers/auth-fixtures.js';
import {
  getSetCookie,
} from './helpers/auth-cookie.helper.js';
import { AuthDomainError } from '../../src/modules/auth/domain/errors/auth-domain.error.js';

describe('Auth login HTTP integration', () => {
  const {
    getHttpServer,
    login,
  } = createAuthTestContext();

  describe('POST /auth/login', () => {
    it('should return the session without the refresh token', async () => {
      const response = await request(getHttpServer())
        .post('/auth/login')
        .set(csrfHeaders)
        .send({ email, password })
        .expect(200)
        .expect('Cache-Control', 'no-store')
        .expect(loginResponse);

      expect(response.text).not.toContain(refreshToken);

      expect(login).toHaveBeenCalledExactlyOnceWith({
        email,
        password,
      });
    });

    it('should issue a signed HttpOnly session cookie', async () => {
      const response = await request(getHttpServer())
        .post('/auth/login')
        .set(csrfHeaders)
        .send({ email, password })
        .expect(200);

      const cookie = getSetCookie(
        response.headers['set-cookie'],
      );

      expect(cookie).toMatch(/^printin_refresh=s%3A/);
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Strict');
      expect(cookie).toContain('Path=/auth');
      expect(cookie).not.toContain('Domain=');
      expect(cookie).not.toContain('Max-Age=');
      expect(cookie).not.toContain('Expires=');
    });

    it('should issue a persistent cookie when rememberMe is true', async () => {
      const response = await request(getHttpServer())
        .post('/auth/login')
        .set(csrfHeaders)
        .send({ email, password, rememberMe: true })
        .expect(200);

      const cookie = getSetCookie(
        response.headers['set-cookie'],
      );

      const maxAge = Number(
        /Max-Age=(\d+)/i.exec(cookie)?.[1],
      );

      expect(maxAge).toBeGreaterThanOrEqual(2591998);
      expect(maxAge).toBeLessThanOrEqual(2592000);
      expect(cookie).toContain('Expires=');
      expect(cookie).toContain('HttpOnly');
    });

    it('should prevent persistent cookies for administrators', async () => {
      login.mockResolvedValueOnce({
        ...loginResult,
        user: {
          ...loginResult.user,
          role: 'admin',
        },
        mfaRequirement: 'enrollment_required',
      });

      const response = await request(getHttpServer())
        .post('/auth/login')
        .set(csrfHeaders)
        .send({ email, password, rememberMe: true })
        .expect(200);

      const cookie = getSetCookie(
        response.headers['set-cookie'],
      );

      expect(cookie).not.toContain('Max-Age=');
      expect(cookie).not.toContain('Expires=');
      expect(response.body.mfaRequirement).toBe(
        'enrollment_required',
      );
    });

    it('should reject invalid credentials without issuing a cookie', async () => {
      login.mockRejectedValueOnce(
        new AuthDomainError('INVALID_CREDENTIALS'),
      );

      const response = await request(getHttpServer())
        .post('/auth/login')
        .set(csrfHeaders)
        .send({ email, password })
        .expect(401)
        .expect({
          statusCode: 401,
          code: 'INVALID_CREDENTIALS',
        });

      expect(
        response.headers['set-cookie'],
      ).toBeUndefined();
    });

    it('should reject an unverified email', async () => {
      login.mockRejectedValueOnce(
        new AuthDomainError('EMAIL_NOT_VERIFIED'),
      );

      await request(getHttpServer())
        .post('/auth/login')
        .set(csrfHeaders)
        .send({ email, password })
        .expect(403)
        .expect({
          statusCode: 403,
          code: 'EMAIL_NOT_VERIFIED',
        });
    });

    it('should return HTTP 429 for locked accounts', async () => {
      login.mockRejectedValueOnce(
        new AuthDomainError('ACCOUNT_LOCKED'),
      );

      await request(getHttpServer())
        .post('/auth/login')
        .set(csrfHeaders)
        .send({ email, password })
        .expect(429)
        .expect({
          statusCode: 429,
          code: 'ACCOUNT_LOCKED',
        });
    });

    it('should reject unexpected properties', async () => {
      await request(getHttpServer())
        .post('/auth/login')
        .set(csrfHeaders)
        .send({
          email,
          password,
          role: 'admin',
        })
        .expect(400);

      expect(login).not.toHaveBeenCalled();
    });

    it('should reject an invalid rememberMe value', async () => {
      await request(getHttpServer())
        .post('/auth/login')
        .set(csrfHeaders)
        .send({
          email,
          password,
          rememberMe: 'true',
        })
        .expect(400);

      expect(login).not.toHaveBeenCalled();
    });

    it('should not expose unexpected internal errors', async () => {
      login.mockRejectedValueOnce(
        new Error('Sensitive internal information'),
      );

      const response = await request(getHttpServer())
        .post('/auth/login')
        .set(csrfHeaders)
        .send({ email, password })
        .expect(500);

      expect(response.text).not.toContain(
        'Sensitive internal information',
      );

      expect(response.body).not.toHaveProperty('stack');
    });
  });
});
