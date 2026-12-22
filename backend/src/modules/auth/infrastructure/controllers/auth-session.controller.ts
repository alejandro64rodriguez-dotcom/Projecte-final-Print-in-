import {
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Req,
  UnauthorizedException,
  UseFilters,
  UseGuards,
} from '@nestjs/common';

import { GetCurrentSessionUseCase } from '../../application/use-cases/get-current-session.use-case.js';

import {
  AuthGuard,
  type AuthenticatedRequest,
} from '../guards/auth.guards.js';

import { AuthExceptionFilter } from '../filters/auth-exception.filter.js';

@Controller('auth')
@UseFilters(AuthExceptionFilter)
export class AuthSessionController {
  constructor(
    @Inject(GetCurrentSessionUseCase)
    private readonly getCurrentSessionUseCase:
      GetCurrentSessionUseCase,
  ) {}

  @Get('me')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async getCurrentSession(
    @Req() request: AuthenticatedRequest,
  ) {
    if (!request.auth) {
      throw new UnauthorizedException(
        'INVALID_ACCESS_TOKEN',
      );
    }

    return this.getCurrentSessionUseCase.execute({
      user: request.auth.user,
      accessToken: request.auth.accessToken,
    });
  }
}