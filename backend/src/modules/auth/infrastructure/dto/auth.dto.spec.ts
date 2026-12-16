import { describe, expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  RegisterDto,
  LoginDto,
  VerifyEmailDto,
  ResendVerificationEmailDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  RefreshSessionDto,
  ChallengeMfaDto,
  VerifyMfaDto,
} from './auth.dto.js';

async function validateDto<T extends object>(
  dto: new () => T,
  data: object,
) {
  return validate(plainToInstance(dto, data), {
    whitelist: true,
    forbidNonWhitelisted: true,
    validationError: {
      target: false,
      value: false,
    },
  });
}

describe('Auth DTOs', () => {
  const email = 'user@example.com';
  const password = 'SecurePassword2026';
  const factorId = '550e8400-e29b-41d4-a716-446655440000';
  const challengeId = '550e8400-e29b-41d4-a716-446655440001';

  describe('RegisterDto', () => {
    const validData = {
      email,
      password,
      confirmPassword: password,
      firstName: 'John',
      lastName: 'Doe',
    };

    it('should accept valid registration data', async () => {
      expect(
        await validateDto(RegisterDto, validData),
      ).toHaveLength(0);
    });

    it.each([
      { email: 'invalid-email' },
      { email: 123 },
      { password: '' },
      { password: 123 },
      { confirmPassword: '' },
      { firstName: '' },
      { lastName: '' },
      { firstName: 123 },
      { lastName: 123 },
    ])('should reject invalid registration data: %j', async (data) => {
      expect(
        await validateDto(RegisterDto, {
          ...validData,
          ...data,
        }),
      ).not.toHaveLength(0);
    });

    it('should reject an injected role', async () => {
      expect(
        await validateDto(RegisterDto, {
          ...validData,
          role: 'admin',
        }),
      ).not.toHaveLength(0);
    });

    it('should reject missing registration fields', async () => {
      expect(
        await validateDto(RegisterDto, {}),
      ).not.toHaveLength(0);
    });
  });

  describe('LoginDto', () => {
    it('should accept valid credentials without rememberMe', async () => {
      expect(
        await validateDto(LoginDto, {
          email,
          password,
        }),
      ).toHaveLength(0);
    });

    it.each([true, false])(
      'should accept rememberMe with boolean value %s',
      async (rememberMe) => {
        expect(
          await validateDto(LoginDto, {
            email,
            password,
            rememberMe,
          }),
        ).toHaveLength(0);
      },
    );

    it.each([
      'true',
      'false',
      1,
      0,
      null,
      {},
      [],
    ])('should reject an invalid rememberMe value: %j', async (rememberMe) => {
      const errors = await validateDto(LoginDto, {
        email,
        password,
        rememberMe,
      });

      expect(errors).not.toHaveLength(0);

      expect(errors[0]?.property).toBe('rememberMe');
    });

    it.each([
      { email: 'invalid-email', password },
      { email, password: '' },
      { email, password: 123 },
      {},
    ])('should reject invalid credentials: %j', async (data) => {
      expect(
        await validateDto(LoginDto, data),
      ).not.toHaveLength(0);
    });

    it('should reject an unexpected role', async () => {
      expect(
        await validateDto(LoginDto, {
          email,
          password,
          role: 'admin',
        }),
      ).not.toHaveLength(0);
    });

    it('should reject a client-supplied refresh token', async () => {
      expect(
        await validateDto(LoginDto, {
          email,
          password,
          refreshToken: 'unexpected-token',
        }),
      ).not.toHaveLength(0);
    });

    it('should reject a client-supplied session expiration', async () => {
      expect(
        await validateDto(LoginDto, {
          email,
          password,
          rememberUntil: 1800000000000,
        }),
      ).not.toHaveLength(0);
    });
  });

  describe('VerifyEmailDto', () => {
    it('should accept a verification token', async () => {
      expect(
        await validateDto(VerifyEmailDto, {
          tokenHash: 'verification-token',
        }),
      ).toHaveLength(0);
    });

    it.each(['', 123, null])(
      'should reject an invalid token: %s',
      async (tokenHash) => {
        expect(
          await validateDto(VerifyEmailDto, { tokenHash }),
        ).not.toHaveLength(0);
      },
    );
  });

  describe.each([
    ResendVerificationEmailDto,
    ForgotPasswordDto,
  ])('%s', (dto) => {
    it('should accept a valid email', async () => {
      expect(
        await validateDto(dto, { email }),
      ).toHaveLength(0);
    });

    it.each(['', 'invalid-email', 123, null])(
      'should reject an invalid email: %s',
      async (invalidEmail) => {
        expect(
          await validateDto(dto, { email: invalidEmail }),
        ).not.toHaveLength(0);
      },
    );
  });

  describe('ResetPasswordDto', () => {
    const validData = {
      tokenHash: 'recovery-token',
      password,
      confirmPassword: password,
    };

    it('should accept valid reset data', async () => {
      expect(
        await validateDto(ResetPasswordDto, validData),
      ).toHaveLength(0);
    });

    it.each([
      { tokenHash: '' },
      { tokenHash: 123 },
      { password: '' },
      { confirmPassword: '' },
    ])('should reject invalid reset data: %j', async (data) => {
      expect(
        await validateDto(ResetPasswordDto, {
          ...validData,
          ...data,
        }),
      ).not.toHaveLength(0);
    });
  });

  describe('RefreshSessionDto', () => {
    it('should accept a refresh token', async () => {
      expect(
        await validateDto(RefreshSessionDto, {
          refreshToken: 'refresh-token',
        }),
      ).toHaveLength(0);
    });

    it.each(['', 123, null])(
      'should reject an invalid refresh token: %s',
      async (refreshToken) => {
        expect(
          await validateDto(RefreshSessionDto, { refreshToken }),
        ).not.toHaveLength(0);
      },
    );
  });

  describe('ChallengeMfaDto', () => {
    it('should accept a valid factor identifier', async () => {
      expect(
        await validateDto(ChallengeMfaDto, { factorId }),
      ).toHaveLength(0);
    });

    it.each(['', 'invalid-id', 123, null])(
      'should reject an invalid factor identifier: %s',
      async (invalidFactorId) => {
        expect(
          await validateDto(ChallengeMfaDto, {
            factorId: invalidFactorId,
          }),
        ).not.toHaveLength(0);
      },
    );
  });

  describe('VerifyMfaDto', () => {
    const validData = {
      factorId,
      challengeId,
      code: '123456',
    };

    it('should accept valid MFA verification data', async () => {
      expect(
        await validateDto(VerifyMfaDto, validData),
      ).toHaveLength(0);
    });

    it.each([
      { factorId: 'invalid-id' },
      { challengeId: 'invalid-id' },
      { code: '' },
      { code: 123456 },
      { code: '12345' },
      { code: '1234567' },
      { code: 'abcdef' },
    ])('should reject invalid MFA data: %j', async (data) => {
      expect(
        await validateDto(VerifyMfaDto, {
          ...validData,
          ...data,
        }),
      ).not.toHaveLength(0);
    });

    it('should preserve leading zeros in a TOTP code', async () => {
      expect(
        await validateDto(VerifyMfaDto, {
          ...validData,
          code: '012345',
        }),
      ).toHaveLength(0);
    });

    it('should reject access tokens provided in the body', async () => {
      expect(
        await validateDto(VerifyMfaDto, {
          ...validData,
          accessToken: 'unexpected-token',
        }),
      ).not.toHaveLength(0);
    });
  });
});