import {
  Catch,
  HttpStatus,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';

import type { Response } from 'express';

import {
  AuthDomainError,
  type AuthDomainErrorCode,
} from '../../domain/errors/auth-domain.error.js';

const AUTH_ERROR_STATUS: Record<AuthDomainErrorCode, HttpStatus> = {
  INVALID_EMAIL: HttpStatus.BAD_REQUEST,
  PASSWORD_TOO_SHORT: HttpStatus.BAD_REQUEST,
  PASSWORD_UPPERCASE_REQUIRED: HttpStatus.BAD_REQUEST,
  PASSWORD_LOWERCASE_REQUIRED: HttpStatus.BAD_REQUEST,
  PASSWORD_NUMBER_REQUIRED: HttpStatus.BAD_REQUEST,
  FIRST_NAME_REQUIRED: HttpStatus.BAD_REQUEST,
  LAST_NAME_REQUIRED: HttpStatus.BAD_REQUEST,
  PASSWORDS_DO_NOT_MATCH: HttpStatus.BAD_REQUEST,
  PASSWORD_REQUIRED: HttpStatus.BAD_REQUEST,

  INVALID_VERIFICATION_TOKEN: HttpStatus.BAD_REQUEST,
  INVALID_CREDENTIALS: HttpStatus.UNAUTHORIZED,
  EMAIL_NOT_VERIFIED: HttpStatus.FORBIDDEN,
  PROFILE_NOT_FOUND: HttpStatus.FORBIDDEN,
  ACCOUNT_LOCKED: HttpStatus.TOO_MANY_REQUESTS,

  INVALID_ACCESS_TOKEN: HttpStatus.UNAUTHORIZED,
  INVALID_REFRESH_TOKEN: HttpStatus.UNAUTHORIZED,
  SESSION_EXPIRED: HttpStatus.UNAUTHORIZED,
  SESSION_REVOKED: HttpStatus.UNAUTHORIZED,

  INVALID_RECOVERY_TOKEN: HttpStatus.BAD_REQUEST,
  RECOVERY_TOKEN_EXPIRED: HttpStatus.BAD_REQUEST,
  PASSWORD_RESET_FAILED: HttpStatus.BAD_REQUEST,
  RECOVERY_RATE_LIMIT_EXCEEDED: HttpStatus.TOO_MANY_REQUESTS,

  MFA_REQUIRED: HttpStatus.FORBIDDEN,
  MFA_ENROLLMENT_REQUIRED: HttpStatus.FORBIDDEN,
  MFA_ENROLLMENT_FAILED: HttpStatus.BAD_REQUEST,
  MFA_FACTOR_LIMIT_EXCEEDED: HttpStatus.CONFLICT,
  INVALID_MFA_FACTOR_ID: HttpStatus.BAD_REQUEST,
  MFA_FACTOR_NOT_FOUND: HttpStatus.NOT_FOUND,
  MFA_CHALLENGE_FAILED: HttpStatus.BAD_REQUEST,
  INVALID_MFA_CHALLENGE_ID: HttpStatus.BAD_REQUEST,
  MFA_CHALLENGE_EXPIRED: HttpStatus.BAD_REQUEST,
  INVALID_MFA_CODE: HttpStatus.UNAUTHORIZED,
  MFA_VERIFICATION_FAILED: HttpStatus.UNAUTHORIZED,
  MFA_RATE_LIMIT_EXCEEDED: HttpStatus.TOO_MANY_REQUESTS,
};

@Catch(AuthDomainError)
export class AuthExceptionFilter
  implements ExceptionFilter<AuthDomainError>
{
  catch(
    exception: AuthDomainError,
    host: ArgumentsHost,
  ): void {
    const response = host
      .switchToHttp()
      .getResponse<Response>();

    const statusCode = AUTH_ERROR_STATUS[exception.code];

    response.status(statusCode).json({
      statusCode,
      code: exception.code,
    });
  }
}