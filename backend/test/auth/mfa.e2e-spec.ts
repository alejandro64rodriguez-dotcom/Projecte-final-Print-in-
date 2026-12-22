import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createAuthTestContext } from './helpers/auth-app.helper.js';
import {
  factorId,
  challengeId,
  authorization,
  accessToken,
  userId,
  sessionId,
  anotherSessionId,
  session,
  csrfHeaders,
  createAccessToken,
} from './helpers/auth-fixtures.js';
import {
  getSetCookie,
  getCookiePair,
} from './helpers/auth-cookie.helper.js';
import { AuthDomainError } from '../../src/modules/auth/domain/errors/auth-domain.error.js';

describe('Auth mfa HTTP integration', () => {
  const {
    getHttpServer,
    getUser,
    findById,
    enrollMfa,
    challengeMfa,
    verifyMfa,
    loginCookie,
  } = createAuthTestContext();

  describe('POST /auth/mfa/enroll', () => {
    it('should enroll an authenticated user', async () => {
      const enrollment = {
        factorId,
        qrCode: 'test-qr-code',
        secret: 'test-secret',
        uri: 'otpauth://totp/printin',
      };

      enrollMfa.mockResolvedValueOnce(enrollment);

      await request(getHttpServer())
        .post('/auth/mfa/enroll')
        .set('Authorization', authorization)
        .expect(201)
        .expect('Cache-Control', 'no-store')
        .expect(enrollment);

      expect(getUser)
        .toHaveBeenCalledExactlyOnceWith(accessToken);

      expect(findById)
        .toHaveBeenCalledExactlyOnceWith(
          userId,
          accessToken,
        );

      expect(enrollMfa).toHaveBeenCalledExactlyOnceWith({
        accessToken,
      });
    });

    it('should reject invalid access tokens', async () => {
      getUser.mockResolvedValueOnce({
        data: { user: null },
        error: {
          status: 401,
          message: 'Invalid token',
        },
      });

      await request(getHttpServer())
        .post('/auth/mfa/enroll')
        .set('Authorization', authorization)
        .expect(401);

      expect(enrollMfa).not.toHaveBeenCalled();
    });

    it('should reject users without a profile', async () => {
      findById.mockResolvedValueOnce(null);

      await request(getHttpServer())
        .post('/auth/mfa/enroll')
        .set('Authorization', authorization)
        .expect(403);

      expect(enrollMfa).not.toHaveBeenCalled();
    });
  });

  describe('POST /auth/mfa/challenge', () => {
    it('should create an MFA challenge', async () => {
      const challenge = {
        id: challengeId,
        expiresAt: 1800000000,
      };

      challengeMfa.mockResolvedValueOnce(challenge);

      await request(getHttpServer())
        .post('/auth/mfa/challenge')
        .set('Authorization', authorization)
        .send({ factorId })
        .expect(200)
        .expect(challenge);

      expect(challengeMfa).toHaveBeenCalledExactlyOnceWith({
        accessToken,
        factorId,
      });
    });

    it('should reject invalid factor identifiers', async () => {
      await request(getHttpServer())
        .post('/auth/mfa/challenge')
        .set('Authorization', authorization)
        .send({ factorId: 'invalid-id' })
        .expect(400);

      expect(challengeMfa).not.toHaveBeenCalled();
    });
  });

  describe('POST /auth/mfa/verify', () => {
    const verificationData = {
      factorId,
      challengeId,
      code: '012345',
    };

    it('should return the upgraded session and rotate the cookie', async () => {
      const cookie = await loginCookie();

      const upgradedSession = {
        accessToken: createAccessToken(sessionId, 'aal2'),
        refreshToken: 'mfa-refresh-token',
        expiresAt: session.expiresAt,
      };

      verifyMfa.mockResolvedValueOnce(upgradedSession);

      const response = await request(getHttpServer())
        .post('/auth/mfa/verify')
        .set(csrfHeaders)
        .set('Authorization', authorization)
        .set('Cookie', cookie)
        .send(verificationData)
        .expect(200)
        .expect('Cache-Control', 'no-store')
        .expect({
          accessToken: upgradedSession.accessToken,
          expiresAt: upgradedSession.expiresAt,
        });

      const rotatedCookie = getCookiePair(
        getSetCookie(response.headers['set-cookie']),
      );

      expect(rotatedCookie).not.toBe(cookie);

      expect(response.text).not.toContain(
        upgradedSession.refreshToken,
      );

      expect(verifyMfa).toHaveBeenCalledExactlyOnceWith({
        accessToken,
        ...verificationData,
      });
    });

    it('should reject MFA verification without a cookie', async () => {
      await request(getHttpServer())
        .post('/auth/mfa/verify')
        .set(csrfHeaders)
        .set('Authorization', authorization)
        .send(verificationData)
        .expect(401);

      expect(verifyMfa).not.toHaveBeenCalled();
    });

    it('should reject verification using a different session', async () => {
      const cookie = await loginCookie();

      const differentAccessToken =
        createAccessToken(anotherSessionId);

      await request(getHttpServer())
        .post('/auth/mfa/verify')
        .set(csrfHeaders)
        .set(
          'Authorization',
          `Bearer ${differentAccessToken}`,
        )
        .set('Cookie', cookie)
        .send(verificationData)
        .expect(401);

      expect(verifyMfa).not.toHaveBeenCalled();
    });

    it('should reject invalid TOTP formats', async () => {
      const cookie = await loginCookie();

      await request(getHttpServer())
        .post('/auth/mfa/verify')
        .set(csrfHeaders)
        .set('Authorization', authorization)
        .set('Cookie', cookie)
        .send({
          ...verificationData,
          code: '12345',
        })
        .expect(400);

      expect(verifyMfa).not.toHaveBeenCalled();
    });

    it('should reject incorrect MFA codes', async () => {
      const cookie = await loginCookie();

      verifyMfa.mockRejectedValueOnce(
        new AuthDomainError('INVALID_MFA_CODE'),
      );

      const response = await request(getHttpServer())
        .post('/auth/mfa/verify')
        .set(csrfHeaders)
        .set('Authorization', authorization)
        .set('Cookie', cookie)
        .send(verificationData)
        .expect(401)
        .expect({
          statusCode: 401,
          code: 'INVALID_MFA_CODE',
        });

      expect(
        response.headers['set-cookie'],
      ).toBeUndefined();
    });
  });
});
