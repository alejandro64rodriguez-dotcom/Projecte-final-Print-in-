import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createAuthTestContext } from './helpers/auth-app.helper.js';
import {
  registrationData,
  email,
} from './helpers/auth-fixtures.js';
import { AuthDomainError } from '../../src/modules/auth/domain/errors/auth-domain.error.js';

describe('Auth registration HTTP integration', () => {
  const {
    getHttpServer,
    register,
    verifyEmail,
    resendVerificationEmail,
  } = createAuthTestContext();

  describe('POST /auth/register', () => {
    it('should register a valid user', async () => {
      await request(getHttpServer())
        .post('/auth/register')
        .send(registrationData)
        .expect(201);

      expect(register).toHaveBeenCalledExactlyOnceWith(
        registrationData,
      );
    });

    it('should reject an invalid email', async () => {
      await request(getHttpServer())
        .post('/auth/register')
        .send({
          ...registrationData,
          email: 'invalid-email',
        })
        .expect(400);

      expect(register).not.toHaveBeenCalled();
    });

    it('should reject an injected admin role', async () => {
      await request(getHttpServer())
        .post('/auth/register')
        .send({
          ...registrationData,
          role: 'admin',
        })
        .expect(400);

      expect(register).not.toHaveBeenCalled();
    });

    it('should reject missing registration fields', async () => {
      await request(getHttpServer())
        .post('/auth/register')
        .send({})
        .expect(400);

      expect(register).not.toHaveBeenCalled();
    });

    it('should map invalid passwords to HTTP 400', async () => {
      register.mockRejectedValueOnce(
        new AuthDomainError('PASSWORD_TOO_SHORT'),
      );

      await request(getHttpServer())
        .post('/auth/register')
        .send({
          ...registrationData,
          password: 'short',
          confirmPassword: 'short',
        })
        .expect(400)
        .expect({
          statusCode: 400,
          code: 'PASSWORD_TOO_SHORT',
        });
    });
  });

  describe('POST /auth/verify-email', () => {
    it('should verify an email', async () => {
      await request(getHttpServer())
        .post('/auth/verify-email')
        .send({ tokenHash: 'verification-token' })
        .expect(204);

      expect(verifyEmail).toHaveBeenCalledExactlyOnceWith(
        'verification-token',
      );
    });

    it('should reject an invalid verification token', async () => {
      await request(getHttpServer())
        .post('/auth/verify-email')
        .send({ tokenHash: '' })
        .expect(400);

      expect(verifyEmail).not.toHaveBeenCalled();
    });
  });

  describe('POST /auth/resend-verification', () => {
    it('should resend the verification email', async () => {
      await request(getHttpServer())
        .post('/auth/resend-verification')
        .send({ email })
        .expect(204);

      expect(resendVerificationEmail)
        .toHaveBeenCalledExactlyOnceWith(email);
    });
  });
});
