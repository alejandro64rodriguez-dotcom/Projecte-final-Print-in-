import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  UnauthorizedException,
  UseFilters,
  UseGuards,
  Header,
  Req,
  Res,
} from '@nestjs/common';

import type { Request, Response } from 'express';

import { RegisterUseCase } from '../../application/use-cases/register.use-case.js';
import { LoginUseCase } from '../../application/use-cases/login.use-case.js';
import { VerifyEmailUseCase } from '../../application/use-cases/verify-email.use-case.js';
import { ResendVerificationEmailUseCase } from '../../application/use-cases/resend-verification-email.use-case.js';
import { ForgotPasswordUseCase } from '../../application/use-cases/forgot-password.use-case.js';
import { ResetPasswordUseCase } from '../../application/use-cases/reset-password.use-case.js';
import { RefreshSessionUseCase } from '../../application/use-cases/refresh-session.use-case.js';
import { LogoutUseCase } from '../../application/use-cases/logout.use-case.js';
import { EnrollMfaUseCase } from '../../application/use-cases/enroll-mfa.use-case.js';
import { ChallengeMfaUseCase } from '../../application/use-cases/challenge-mfa.use-case.js';
import { VerifyMfaUseCase } from '../../application/use-cases/verify-mfa.use-case.js';

import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';
import { AuthExceptionFilter } from '../filters/auth-exception.filter.js';
import { AuthGuard } from '../guards/auth.guards.js';
import { CsrfGuard } from '../guards/csrf.guard.js';
import { RefreshCookieService } from '../services/refresh-cookie.service.js';
import { mapSessionResponse } from '../mappers/auth-response.mapper.js';

import {
  RegisterDto,
  LoginDto,
  VerifyEmailDto,
  ResendVerificationEmailDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  ChallengeMfaDto,
  VerifyMfaDto,
} from '../dto/auth.dto.js';

@Controller('auth')
@UseFilters(AuthExceptionFilter)
export class AuthController {
  constructor(
    @Inject(RegisterUseCase)
    private readonly registerUseCase: RegisterUseCase,

    @Inject(LoginUseCase)
    private readonly loginUseCase: LoginUseCase,

    @Inject(VerifyEmailUseCase)
    private readonly verifyEmailUseCase: VerifyEmailUseCase,

    @Inject(ResendVerificationEmailUseCase)
    private readonly resendVerificationEmailUseCase: ResendVerificationEmailUseCase,

    @Inject(ForgotPasswordUseCase)
    private readonly forgotPasswordUseCase: ForgotPasswordUseCase,

    @Inject(ResetPasswordUseCase)
    private readonly resetPasswordUseCase: ResetPasswordUseCase,

    @Inject(RefreshSessionUseCase)
    private readonly refreshSessionUseCase: RefreshSessionUseCase,

    @Inject(LogoutUseCase)
    private readonly logoutUseCase: LogoutUseCase,

    @Inject(EnrollMfaUseCase)
    private readonly enrollMfaUseCase: EnrollMfaUseCase,

    @Inject(ChallengeMfaUseCase)
    private readonly challengeMfaUseCase: ChallengeMfaUseCase,

    @Inject(VerifyMfaUseCase)
    private readonly verifyMfaUseCase: VerifyMfaUseCase,

    @Inject(RefreshCookieService)
    private readonly refreshCookieService: RefreshCookieService,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() dto: RegisterDto) {
    await this.registerUseCase.execute(dto);
  }

  @Post('login')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.loginUseCase.execute({
      email: dto.email,
      password: dto.password,
    });

    const rememberMe =
      result.user.role === 'user' &&
      dto.rememberMe === true;

    this.refreshCookieService.issue(
      response,
      result.session,
      rememberMe,
    );

    return {
      user: result.user,
      session: mapSessionResponse(result.session),
      mfaRequirement: result.mfaRequirement,
    };
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.NO_CONTENT)
  async verifyEmail(@Body() dto: VerifyEmailDto) {
    await this.verifyEmailUseCase.execute(dto.tokenHash);
  }

  @Post('resend-verification')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resendVerificationEmail(
    @Body() dto: ResendVerificationEmailDto,
  ) {
    await this.resendVerificationEmailUseCase.execute(
      dto.email,
    );
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    await this.forgotPasswordUseCase.execute(dto.email);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.resetPasswordUseCase.execute(dto);
  }

  @Post('refresh')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async refreshSession(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const payload = this.refreshCookieService.read(
      request,
    );

    if (!payload) {
      this.refreshCookieService.clear(response);

      throw new UnauthorizedException(
        'INVALID_REFRESH_TOKEN',
      );
    }

    try {
      const session =
        await this.refreshSessionUseCase.execute(
          payload.refreshToken,
        );

      this.refreshCookieService.rotate(
        response,
        session,
        payload,
      );

      return mapSessionResponse(session);
    } catch (error) {
      if (this.isInvalidSessionError(error)) {
        this.refreshCookieService.clear(response);
      }

      throw error;
    }
  }

  @Post('logout')
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    try {
      const payload = this.refreshCookieService.read(
        request,
      );

      if (!payload) {
        return;
      }

      const session =
        await this.refreshSessionUseCase.execute(
          payload.refreshToken,
        );

      this.refreshCookieService.assertSameSession(
        session.accessToken,
        payload,
      );

      await this.logoutUseCase.execute(
        session.accessToken,
      );
    } catch (error) {
      if (!this.isInvalidSessionError(error)) {
        throw error;
      }
    } finally {
      this.refreshCookieService.clear(response);
    }
  }

  @Post('mfa/enroll')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  async enrollMfa(
    @Headers('authorization') authorization?: string,
  ) {
    const accessToken =
      this.extractAccessToken(authorization);

    return this.enrollMfaUseCase.execute({
      accessToken,
    });
  }

  @Post('mfa/challenge')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  async challengeMfa(
    @Headers('authorization')
    authorization: string | undefined,

    @Body() dto: ChallengeMfaDto,
  ) {
    const accessToken =
      this.extractAccessToken(authorization);

    return this.challengeMfaUseCase.execute({
      accessToken,
      factorId: dto.factorId,
    });
  }

  @Post('mfa/verify')
  @UseGuards(CsrfGuard, AuthGuard)
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async verifyMfa(
    @Headers('authorization')
    authorization: string | undefined,

    @Body() dto: VerifyMfaDto,

    @Req() request: Request,

    @Res({ passthrough: true }) response: Response,
  ) {
    const accessToken =
      this.extractAccessToken(authorization);

    const payload = this.refreshCookieService.read(
      request,
    );

    if (!payload) {
      throw new UnauthorizedException(
        'INVALID_REFRESH_TOKEN',
      );
    }

    this.refreshCookieService.assertSameSession(
      accessToken,
      payload,
    );

    const session =
      await this.verifyMfaUseCase.execute({
        accessToken,
        factorId: dto.factorId,
        challengeId: dto.challengeId,
        code: dto.code,
      });

    this.refreshCookieService.rotate(
      response,
      session,
      payload,
    );

    return mapSessionResponse(session);
  }

  private isInvalidSessionError(
    error: unknown,
  ): boolean {
    return (
      error instanceof AuthDomainError &&
      (
        error.code === 'INVALID_REFRESH_TOKEN' ||
        error.code === 'SESSION_REVOKED' ||
        error.code === 'SESSION_EXPIRED'
      )
    );
  }

  private extractAccessToken(
    authorization?: string,
  ): string {
    const match = /^Bearer[ \t]+(\S+)$/i.exec(
      authorization ?? '',
    );

    if (!match?.[1]) {
      throw new UnauthorizedException(
        'INVALID_ACCESS_TOKEN',
      );
    }

    return match[1];
  }
}