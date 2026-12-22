import {
  Injectable,
  ForbiddenException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';

@Injectable()
export class CsrfGuard implements CanActivate {
  private readonly trustedOrigin: string;

  constructor(config: ConfigService) {
    this.trustedOrigin =
      config.getOrThrow<string>('FRONTEND_URL');
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<Request>();

    const origin = request.headers.origin;

    const csrfHeader =
      request.headers['x-csrf-protection'];

    if (
      origin !== this.trustedOrigin ||
      csrfHeader !== '1'
    ) {
      throw new ForbiddenException(
        'CSRF_VALIDATION_FAILED',
      );
    }

    return true;
  }
}