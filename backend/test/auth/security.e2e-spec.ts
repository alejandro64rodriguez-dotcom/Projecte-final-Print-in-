import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createAuthTestContext } from './helpers/auth-app.helper.js';
import {
  csrfHeaders,
  frontendOrigin,
} from './helpers/auth-fixtures.js';

describe('Auth security HTTP integration', () => {
  const {
    getHttpServer,
    loginCookie,
    login,
    refreshSession,
    logout,
    verifyMfa,
    getUser,
    enrollMfa,
    challengeMfa,
  } = createAuthTestContext();

  describe('CSRF protection', () => {
    const protectedPaths = [
      '/auth/login',
      '/auth/refresh',
      '/auth/logout',
      '/auth/mfa/verify',
    ];

    it.each(protectedPaths)(
      'should reject %s without an origin',
      async (path) => {
        await request(getHttpServer())
          .post(path)
          .set('X-CSRF-Protection', '1')
          .expect(403);
      },
    );

    it.each(protectedPaths)(
      'should reject %s without the CSRF header',
      async (path) => {
        await request(getHttpServer())
          .post(path)
          .set('Origin', frontendOrigin)
          .expect(403);
      },
    );

    it.each(protectedPaths)(
      'should reject %s from an untrusted origin',
      async (path) => {
        await request(getHttpServer())
          .post(path)
          .set({
            Origin: 'https://malicious.example.com',
            'X-CSRF-Protection': '1',
          })
          .expect(403);

        expect(login).not.toHaveBeenCalled();
        expect(refreshSession).not.toHaveBeenCalled();
        expect(logout).not.toHaveBeenCalled();
        expect(verifyMfa).not.toHaveBeenCalled();
      },
    );

    it('should reject logout with a valid cookie but no CSRF header', async () => {
      const cookie = await loginCookie();

      await request(getHttpServer())
        .post('/auth/logout')
        .set('Origin', frontendOrigin)
        .set('Cookie', cookie)
        .expect(403);

      expect(refreshSession).not.toHaveBeenCalled();
      expect(logout).not.toHaveBeenCalled();
    });
  });

  describe('CORS configuration', () => {
    it('should permit credentialed requests from the frontend', async () => {
      await request(getHttpServer())
        .options('/auth/login')
        .set('Origin', frontendOrigin)
        .set('Access-Control-Request-Method', 'POST')
        .set(
          'Access-Control-Request-Headers',
          'content-type,x-csrf-protection',
        )
        .expect(204)
        .expect(
          'Access-Control-Allow-Origin',
          frontendOrigin,
        )
        .expect(
          'Access-Control-Allow-Credentials',
          'true',
        );
    });
  });

  describe('Protected endpoints', () => {
    it.each([
      '/auth/mfa/enroll',
      '/auth/mfa/challenge',
      '/auth/mfa/verify',
    ])('should reject %s without authorization', async (path) => {
      await request(getHttpServer())
        .post(path)
        .set(csrfHeaders)
        .expect(401);

      expect(getUser).not.toHaveBeenCalled();
      expect(enrollMfa).not.toHaveBeenCalled();
      expect(challengeMfa).not.toHaveBeenCalled();
      expect(verifyMfa).not.toHaveBeenCalled();
    });
  });
});
