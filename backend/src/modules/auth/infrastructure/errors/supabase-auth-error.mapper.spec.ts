import { describe, expect, it } from 'vitest';
import { AuthApiError } from '@supabase/supabase-js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';
import {
  mapSupabaseAuthError,
  type AuthOperation,
} from './supabase-auth-error.mapper.js';

describe('SupabaseAuthErrorMapper', () => {
  describe('existing authentication errors', () => {
    it.each([
      ['invalid_credentials', 'login', 'INVALID_CREDENTIALS'],
      ['email_not_confirmed', 'login', 'EMAIL_NOT_VERIFIED'],
      ['refresh_token_not_found', 'refreshSession', 'INVALID_REFRESH_TOKEN'],
      ['refresh_token_already_used', 'refreshSession', 'SESSION_REVOKED'],
      ['session_not_found', 'refreshSession', 'SESSION_REVOKED'],
      ['session_expired', 'refreshSession', 'SESSION_EXPIRED'],
      ['otp_expired', 'verifyEmail', 'INVALID_VERIFICATION_TOKEN'],
      ['otp_expired', 'resetPassword', 'INVALID_RECOVERY_TOKEN'],
      ['over_email_send_rate_limit', 'forgotPassword', 'RECOVERY_RATE_LIMIT_EXCEEDED'],
      ['over_request_rate_limit', 'forgotPassword', 'RECOVERY_RATE_LIMIT_EXCEEDED'],
    ] as const)(
      'should map %s during %s to %s',
      (code, operation, expectedCode) => {
        const error = new AuthApiError('Provider error', 400, code);

        const result = mapSupabaseAuthError(error, operation);

        expect(result).toBeInstanceOf(AuthDomainError);
        expect(result).toHaveProperty('code', expectedCode);
      },
    );
  });

  describe('MFA errors', () => {
    it.each([
      [
        'too_many_enrolled_mfa_factors',
        'enrollMfa',
        'MFA_FACTOR_LIMIT_EXCEEDED',
      ],
      [
        'mfa_factor_name_conflict',
        'enrollMfa',
        'MFA_ENROLLMENT_FAILED',
      ],
      [
        'mfa_factor_not_found',
        'challengeMfa',
        'MFA_FACTOR_NOT_FOUND',
      ],
      [
        'mfa_factor_not_found',
        'verifyMfa',
        'MFA_FACTOR_NOT_FOUND',
      ],
      [
        'mfa_challenge_expired',
        'verifyMfa',
        'MFA_CHALLENGE_EXPIRED',
      ],
      [
        'mfa_verification_failed',
        'verifyMfa',
        'MFA_VERIFICATION_FAILED',
      ],
      [
        'mfa_verification_rejected',
        'verifyMfa',
        'MFA_VERIFICATION_FAILED',
      ],
      [
        'mfa_ip_address_mismatch',
        'verifyMfa',
        'MFA_VERIFICATION_FAILED',
      ],
      [
        'mfa_totp_enroll_not_enabled',
        'enrollMfa',
        'MFA_ENROLLMENT_FAILED',
      ],
      [
        'mfa_totp_verify_not_enabled',
        'verifyMfa',
        'MFA_VERIFICATION_FAILED',
      ],
    ] as const)(
      'should map %s during %s to %s',
      (code, operation, expectedCode) => {
        const error = new AuthApiError('MFA provider error', 400, code);

        const result = mapSupabaseAuthError(error, operation);

        expect(result).toBeInstanceOf(AuthDomainError);
        expect(result).toHaveProperty('code', expectedCode);
      },
    );

    it.each([
      'enrollMfa',
      'challengeMfa',
      'verifyMfa',
    ] as const)(
      'should map rate limit errors during %s',
      (operation) => {
        const error = new AuthApiError(
          'Rate limit exceeded',
          429,
          'over_request_rate_limit',
        );

        const result = mapSupabaseAuthError(error, operation);

        expect(result).toBeInstanceOf(AuthDomainError);
        expect(result).toHaveProperty(
          'code',
          'MFA_RATE_LIMIT_EXCEEDED',
        );
      },
    );
  });

  describe('unmapped errors', () => {
    it('should preserve unknown provider errors', () => {
  const error = new AuthApiError('Unexpected error', 500, undefined);

  expect(mapSupabaseAuthError(error, 'login')).toBe(error);
});

    it.each([
      'login',
      'register',
      'refreshSession',
    ] as const)(
      'should not map unrelated rate limit errors during %s',
      (operation: AuthOperation) => {
        const error = new AuthApiError(
          'Rate limit exceeded',
          429,
          'over_request_rate_limit',
        );

        expect(mapSupabaseAuthError(error, operation)).toBe(error);
      },
    );
  });
});