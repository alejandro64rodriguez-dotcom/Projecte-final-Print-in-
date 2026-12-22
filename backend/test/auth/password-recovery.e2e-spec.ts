import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createAuthTestContext } from './helpers/auth-app.helper.js';
import {
  email,
  password,
} from './helpers/auth-fixtures.js';
import { AuthDomainError } from '../../src/modules/auth/domain/errors/auth-domain.error.js';

describe('Auth password-recovery HTTP integration', () => {
  const {
    getHttpServer,
    forgotPassword,
    resetPassword,
  } = createAuthTestContext();

  describe('POST /auth/forgot-password', () => {
    it('should request password recovery', async () => {
      await request(getHttpServer())
        .post('/auth/forgot-password')
        .send({ email })
        .expect(204);

      expect(forgotPassword)
        .toHaveBeenCalledExactlyOnceWith(email);
    });

    it('should reject invalid email addresses', async () => {
      await request(getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: 'invalid' })
        .expect(400);

      expect(forgotPassword).not.toHaveBeenCalled();
    });
  });

  describe('POST /auth/reset-password', () => {
    const resetData = {
      tokenHash: 'recovery-token',
      password,
      confirmPassword: password,
    };

    it('should reset the password', async () => {
      await request(getHttpServer())
        .post('/auth/reset-password')
        .send(resetData)
        .expect(204);

      expect(resetPassword)
        .toHaveBeenCalledExactlyOnceWith(resetData);
    });

    it('should reject mismatched passwords', async () => {
      resetPassword.mockRejectedValueOnce(
        new AuthDomainError('PASSWORDS_DO_NOT_MATCH'),
      );

      await request(getHttpServer())
        .post('/auth/reset-password')
        .send({
          ...resetData,
          confirmPassword: 'DifferentPassword2026',
        })
        .expect(400)
        .expect({
          statusCode: 400,
          code: 'PASSWORDS_DO_NOT_MATCH',
        });
    });
  });
});
