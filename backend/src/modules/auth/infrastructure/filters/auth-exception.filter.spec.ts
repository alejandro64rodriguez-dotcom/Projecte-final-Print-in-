import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpStatus, type ArgumentsHost } from '@nestjs/common';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';
import { AuthExceptionFilter } from './auth-exception.filter.js';

describe('AuthExceptionFilter', () => {
  const json = vi.fn();
  const status = vi.fn();
  const getResponse = vi.fn();

  const host = {
    switchToHttp: () => ({
      getResponse,
    }),
  } as unknown as ArgumentsHost;

  let filter: AuthExceptionFilter;

  beforeEach(() => {
    vi.resetAllMocks();

    status.mockReturnValue({ json });
    getResponse.mockReturnValue({ status });

    filter = new AuthExceptionFilter();
  });

  it.each([
    ['INVALID_EMAIL', HttpStatus.BAD_REQUEST],
    ['PASSWORD_TOO_SHORT', HttpStatus.BAD_REQUEST],
    ['PASSWORD_UPPERCASE_REQUIRED', HttpStatus.BAD_REQUEST],
    ['PASSWORD_LOWERCASE_REQUIRED', HttpStatus.BAD_REQUEST],
    ['PASSWORD_NUMBER_REQUIRED', HttpStatus.BAD_REQUEST],
    ['FIRST_NAME_REQUIRED', HttpStatus.BAD_REQUEST],
    ['LAST_NAME_REQUIRED', HttpStatus.BAD_REQUEST],
    ['PASSWORDS_DO_NOT_MATCH', HttpStatus.BAD_REQUEST],
    ['PASSWORD_REQUIRED', HttpStatus.BAD_REQUEST],
    ['INVALID_VERIFICATION_TOKEN', HttpStatus.BAD_REQUEST],
    ['INVALID_CREDENTIALS', HttpStatus.UNAUTHORIZED],
    ['EMAIL_NOT_VERIFIED', HttpStatus.FORBIDDEN],
    ['PROFILE_NOT_FOUND', HttpStatus.FORBIDDEN],
    ['ACCOUNT_LOCKED', HttpStatus.TOO_MANY_REQUESTS],
    ['INVALID_ACCESS_TOKEN', HttpStatus.UNAUTHORIZED],
    ['INVALID_REFRESH_TOKEN', HttpStatus.UNAUTHORIZED],
    ['SESSION_EXPIRED', HttpStatus.UNAUTHORIZED],
    ['SESSION_REVOKED', HttpStatus.UNAUTHORIZED],
    ['INVALID_RECOVERY_TOKEN', HttpStatus.BAD_REQUEST],
    ['RECOVERY_TOKEN_EXPIRED', HttpStatus.BAD_REQUEST],
    ['PASSWORD_RESET_FAILED', HttpStatus.BAD_REQUEST],
    ['RECOVERY_RATE_LIMIT_EXCEEDED', HttpStatus.TOO_MANY_REQUESTS],
    ['MFA_REQUIRED', HttpStatus.FORBIDDEN],
    ['MFA_ENROLLMENT_REQUIRED', HttpStatus.FORBIDDEN],
    ['MFA_ENROLLMENT_FAILED', HttpStatus.BAD_REQUEST],
    ['MFA_FACTOR_LIMIT_EXCEEDED', HttpStatus.CONFLICT],
    ['INVALID_MFA_FACTOR_ID', HttpStatus.BAD_REQUEST],
    ['MFA_FACTOR_NOT_FOUND', HttpStatus.NOT_FOUND],
    ['MFA_CHALLENGE_FAILED', HttpStatus.BAD_REQUEST],
    ['INVALID_MFA_CHALLENGE_ID', HttpStatus.BAD_REQUEST],
    ['MFA_CHALLENGE_EXPIRED', HttpStatus.BAD_REQUEST],
    ['INVALID_MFA_CODE', HttpStatus.UNAUTHORIZED],
    ['MFA_VERIFICATION_FAILED', HttpStatus.UNAUTHORIZED],
    ['MFA_RATE_LIMIT_EXCEEDED', HttpStatus.TOO_MANY_REQUESTS],
  ] as const)(
    'should map %s to HTTP status %s',
    (code, expectedStatus) => {
      filter.catch(new AuthDomainError(code), host);

      expect(status).toHaveBeenCalledExactlyOnceWith(
        expectedStatus,
      );

      expect(json).toHaveBeenCalledExactlyOnceWith({
        statusCode: expectedStatus,
        code,
      });
    },
  );

  it('should not expose internal stack traces', () => {
    const error = new AuthDomainError('INVALID_CREDENTIALS');

    filter.catch(error, host);

    const response = json.mock.calls[0][0];

    expect(response).not.toHaveProperty('stack');
    expect(response).not.toHaveProperty('cause');
  });

  it('should not expose sensitive information from error messages', () => {
    const error = new AuthDomainError('INVALID_ACCESS_TOKEN');

    error.message = 'Sensitive authentication information';

    filter.catch(error, host);

    expect(json).toHaveBeenCalledExactlyOnceWith({
      statusCode: HttpStatus.UNAUTHORIZED,
      code: 'INVALID_ACCESS_TOKEN',
    });
  });
});