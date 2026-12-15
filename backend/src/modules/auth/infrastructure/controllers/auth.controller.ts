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
} from '@nestjs/common';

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

import { AuthExceptionFilter } from '../filters/auth-exception.filter.js';
import { AuthGuard } from '../guards/auth.guards.js';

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
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() dto: RegisterDto) {
    await this.registerUseCase.execute(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async login(@Body() dto: LoginDto) {
    return this.loginUseCase.execute(dto);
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
    await this.resendVerificationEmailUseCase.execute(dto.email);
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
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async refreshSession(@Body() dto: RefreshSessionDto) {
    return this.refreshSessionUseCase.execute(dto.refreshToken);
  }

  @Post('logout')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Headers('authorization') authorization?: string,
  ) {
    const accessToken = this.extractAccessToken(authorization);

    await this.logoutUseCase.execute(accessToken);
  }

  @Post('mfa/enroll')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  async enrollMfa(
    @Headers('authorization') authorization?: string,
  ) {
    const accessToken = this.extractAccessToken(authorization);

    return this.enrollMfaUseCase.execute({ accessToken });
  }

  @Post('mfa/challenge')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  async challengeMfa(
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: ChallengeMfaDto,
  ) {
    const accessToken = this.extractAccessToken(authorization);

    return this.challengeMfaUseCase.execute({
      accessToken,
      factorId: dto.factorId,
    });
  }

  @Post('mfa/verify')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async verifyMfa(
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: VerifyMfaDto,
  ) {
    const accessToken = this.extractAccessToken(authorization);

    return this.verifyMfaUseCase.execute({
      accessToken,
      factorId: dto.factorId,
      challengeId: dto.challengeId,
      code: dto.code,
    });
  }

  private extractAccessToken(authorization?: string): string {
    const match = /^Bearer[ \t]+(\S+)$/i.exec(
      authorization ?? '',
    );

    if (!match?.[1]) {
      throw new UnauthorizedException('INVALID_ACCESS_TOKEN');
    }

    return match[1];
  }
}