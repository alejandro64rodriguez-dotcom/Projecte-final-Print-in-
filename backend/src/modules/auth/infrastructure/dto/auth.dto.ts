import {
  IsEmail,
  IsString,
  IsNotEmpty,
  IsUUID,
  IsBoolean,
  ValidateIf,
  Matches,
} from 'class-validator';

export class RegisterDto {
  @IsEmail()
  email!: string;

  @IsString()
  @IsNotEmpty()
  password!: string;

  @IsString()
  @IsNotEmpty()
  confirmPassword!: string;

  @IsString()
  @IsNotEmpty()
  firstName!: string;

  @IsString()
  @IsNotEmpty()
  lastName!: string;
}

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @IsNotEmpty()
  password!: string;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsBoolean()
  rememberMe?: boolean;
}

export class VerifyEmailDto {
  @IsString()
  @IsNotEmpty()
  tokenHash!: string;
}

export class ResendVerificationEmailDto {
  @IsEmail()
  email!: string;
}

export class ForgotPasswordDto {
  @IsEmail()
  email!: string;
}

export class ResetPasswordDto {
  @IsString()
  @IsNotEmpty()
  tokenHash!: string;

  @IsString()
  @IsNotEmpty()
  password!: string;

  @IsString()
  @IsNotEmpty()
  confirmPassword!: string;
}

export class RefreshSessionDto {
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}

export class ChallengeMfaDto {
  @IsUUID()
  factorId!: string;
}

export class VerifyMfaDto {
  @IsUUID()
  factorId!: string;

  @IsUUID()
  challengeId!: string;

  @IsString()
  @Matches(/^[0-9]{6}$/)
  code!: string;
}