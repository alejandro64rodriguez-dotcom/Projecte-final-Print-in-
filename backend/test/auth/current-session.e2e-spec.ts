import { describe, expect, it } from 'vitest';
import request from 'supertest';

import { createAuthTestContext } from './helpers/auth-app.helper.js';

import {
  accessToken,
  authorization,
  profile,
  loginResult,
  factorId,
  challengeId,
  csrfHeaders,
  refreshToken,
} from './helpers/auth-fixtures.js';

describe('Current session HTTP integration', () => {
  const {
    getHttpServer,
    getUser,
    findById,
    loginCookie,
    refreshSession,
    getAssuranceLevel,
    listFactors,
  } = createAuthTestContext();

  describe('GET /auth/me', () => {
    it('should return the authenticated user and current authentication state', async () => {
      await request(getHttpServer())
        .get('/auth/me')
        .set('Authorization', authorization)
        .expect(200)
        .expect('Cache-Control', 'no-store')
        .expect({
          user: loginResult.user,
          mfaRequirement: 'none',
          mfaFactors: [],
        });

      expect(getUser)
        .toHaveBeenCalledExactlyOnceWith(accessToken);

      expect(findById)
        .toHaveBeenCalledExactlyOnceWith(
          profile.id,
          accessToken,
        );

      expect(getAssuranceLevel)
        .toHaveBeenCalledExactlyOnceWith(accessToken);

      expect(listFactors).not.toHaveBeenCalled();
    });

    it('should not expose session tokens', async () => {
      const response = await request(getHttpServer())
        .get('/auth/me')
        .set('Authorization', authorization)
        .expect(200);

      expect(response.text).not.toContain(accessToken);
      expect(response.text).not.toContain(refreshToken);

      expect(
        response.headers['set-cookie'],
      ).toBeUndefined();
    });

    it('should reject unauthenticated requests', async () => {
      await request(getHttpServer())
        .get('/auth/me')
        .expect(401);

      expect(getUser).not.toHaveBeenCalled();
      expect(getAssuranceLevel).not.toHaveBeenCalled();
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
        .get('/auth/me')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);

      expect(findById).not.toHaveBeenCalled();
    });

    it('should reject missing profiles', async () => {
      findById.mockResolvedValueOnce(null);

      await request(getHttpServer())
        .get('/auth/me')
        .set('Authorization', authorization)
        .expect(403);

      expect(getAssuranceLevel).not.toHaveBeenCalled();
    });

    it('should require MFA enrollment for administrators', async () => {
      findById.mockResolvedValueOnce({
        ...profile,
        role: 'admin',
      });

      await request(getHttpServer())
        .get('/auth/me')
        .set('Authorization', authorization)
        .expect(200)
        .expect({
          user: {
            ...loginResult.user,
            role: 'admin',
          },
          mfaRequirement: 'enrollment_required',
          mfaFactors: [],
        });
    });

    it('should return only verified MFA factors when verification is required', async () => {
      getAssuranceLevel.mockResolvedValueOnce({
        currentLevel: 'aal1',
        nextLevel: 'aal2',
      });

      const verifiedFactor = {
        id: factorId,
        type: 'totp',
        status: 'verified',
        friendlyName: 'Printin',
      };

      listFactors.mockResolvedValueOnce([
        verifiedFactor,
        {
          id: challengeId,
          type: 'totp',
          status: 'unverified',
          friendlyName: 'Pending factor',
        },
      ]);

      await request(getHttpServer())
        .get('/auth/me')
        .set('Authorization', authorization)
        .expect(200)
        .expect({
          user: loginResult.user,
          mfaRequirement: 'verification_required',
          mfaFactors: [verifiedFactor],
        });

      expect(listFactors)
        .toHaveBeenCalledExactlyOnceWith(accessToken);
    });

    it('should allow an administrator with aal2 assurance', async () => {
      findById.mockResolvedValueOnce({
        ...profile,
        role: 'admin',
      });

      getAssuranceLevel.mockResolvedValueOnce({
        currentLevel: 'aal2',
        nextLevel: 'aal2',
      });

      await request(getHttpServer())
        .get('/auth/me')
        .set('Authorization', authorization)
        .expect(200)
        .expect({
          user: {
            ...loginResult.user,
            role: 'admin',
          },
          mfaRequirement: 'none',
          mfaFactors: [],
        });
    });

    it('should reject revoked MFA sessions', async () => {
      getAssuranceLevel.mockResolvedValueOnce({
        currentLevel: 'aal2',
        nextLevel: 'aal1',
      });

      await request(getHttpServer())
        .get('/auth/me')
        .set('Authorization', authorization)
        .expect(401)
        .expect({
          statusCode: 401,
          code: 'SESSION_REVOKED',
        });
    });

    it('should restore the authentication state after refreshing the session', async () => {
      const cookie = await loginCookie();

      const refreshed = await request(getHttpServer())
        .post('/auth/refresh')
        .set(csrfHeaders)
        .set('Cookie', cookie)
        .expect(200);

      await request(getHttpServer())
        .get('/auth/me')
        .set(
          'Authorization',
          `Bearer ${refreshed.body.accessToken}`,
        )
        .expect(200)
        .expect({
          user: loginResult.user,
          mfaRequirement: 'none',
          mfaFactors: [],
        });

      expect(refreshSession)
        .toHaveBeenCalledExactlyOnceWith(refreshToken);
    });
  });
});