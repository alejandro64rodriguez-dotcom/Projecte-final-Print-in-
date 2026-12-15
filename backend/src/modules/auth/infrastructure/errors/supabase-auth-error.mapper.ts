import type { AuthError } from '@supabase/supabase-js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

export type AuthOperation =
  | 'register'
  | 'verifyEmail'
  | 'resendVerificationEmail'
  | 'login'
  | 'refreshSession'
  | 'logout'
  | 'forgotPassword'
  | 'resetPassword'
  | 'enrollMfa'
  | 'challengeMfa'
  | 'verifyMfa';

export function mapSupabaseAuthError(
  error: AuthError,
  operation: AuthOperation,
): Error {
  switch (error.code) {
    case 'invalid_credentials':
      return new AuthDomainError('INVALID_CREDENTIALS');

    case 'email_not_confirmed':
      return new AuthDomainError('EMAIL_NOT_VERIFIED');

    case 'refresh_token_not_found':
      return new AuthDomainError('INVALID_REFRESH_TOKEN');

    case 'refresh_token_already_used':
    case 'session_not_found':
      return new AuthDomainError('SESSION_REVOKED');

    case 'session_expired':
      return new AuthDomainError('SESSION_EXPIRED');

    case 'otp_expired':
      if (operation === 'verifyEmail') {
        return new AuthDomainError('INVALID_VERIFICATION_TOKEN');
      }

      if (operation === 'resetPassword') {
        return new AuthDomainError('INVALID_RECOVERY_TOKEN');
      }

      break;

    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      if (operation === 'forgotPassword') {
        return new AuthDomainError('RECOVERY_RATE_LIMIT_EXCEEDED');
      }

      if (
        error.code === 'over_request_rate_limit' &&
        (
          operation === 'enrollMfa' ||
          operation === 'challengeMfa' ||
          operation === 'verifyMfa'
        )
      ) {
        return new AuthDomainError('MFA_RATE_LIMIT_EXCEEDED');
      }

      break;

    case 'too_many_enrolled_mfa_factors':
      return new AuthDomainError('MFA_FACTOR_LIMIT_EXCEEDED');

    case 'mfa_factor_name_conflict':
    case 'mfa_totp_enroll_not_enabled':
      return new AuthDomainError('MFA_ENROLLMENT_FAILED');

    case 'mfa_factor_not_found':
      return new AuthDomainError('MFA_FACTOR_NOT_FOUND');

    case 'mfa_challenge_expired':
      return new AuthDomainError('MFA_CHALLENGE_EXPIRED');

    case 'mfa_verification_failed':
    case 'mfa_verification_rejected':
    case 'mfa_ip_address_mismatch':
    case 'mfa_totp_verify_not_enabled':
      return new AuthDomainError('MFA_VERIFICATION_FAILED');
  }

  return error;
}