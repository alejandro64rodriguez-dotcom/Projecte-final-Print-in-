import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../../../../infrastructure/supabase/supabase.service.js';
import type {
  MfaProviderPort,
  EnrollMfaData,
  ChallengeMfaData,
  VerifyMfaData,
} from '../../application/ports/mfa-provider.port.js';
import type {
  MfaEnrollment,
  MfaChallenge,
  MfaFactor,
  MfaAssurance,
  AuthAssuranceLevel,
} from '../../domain/entities/mfa.entity.js';
import type { Session } from '../../domain/entities/session.entity.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';
import { mapSupabaseAuthError } from '../errors/supabase-auth-error.mapper.js';
import { mapSupabaseMfaSession } from '../mappers/supabase-session.mapper.js';

@Injectable()
export class SupabaseMfaAdapter implements MfaProviderPort {
  constructor(
    private readonly supabaseService: SupabaseService,
  ) {}

  async enroll(data: EnrollMfaData): Promise<MfaEnrollment> {
    const client =
      this.supabaseService.createAuthenticatedAuthClient(
        data.accessToken,
      );

    const { data: result, error } = await client.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: data.friendlyName,
    });

    if (error) {
      throw mapSupabaseAuthError(error, 'enrollMfa');
    }

    if (
      !result ||
      !result.id ||
      !result.totp?.qr_code ||
      !result.totp.secret ||
      !result.totp.uri
    ) {
      throw new AuthDomainError('MFA_ENROLLMENT_FAILED');
    }

    return {
      factorId: result.id,
      qrCode: result.totp.qr_code,
      secret: result.totp.secret,
      uri: result.totp.uri,
    };
  }

  async challenge(data: ChallengeMfaData): Promise<MfaChallenge> {
    const client =
      this.supabaseService.createAuthenticatedAuthClient(
        data.accessToken,
      );

    const { data: result, error } = await client.auth.mfa.challenge({
      factorId: data.factorId,
    });

    if (error) {
      throw mapSupabaseAuthError(error, 'challengeMfa');
    }

    if (
      !result ||
      !result.id ||
      !Number.isFinite(result.expires_at) ||
      result.expires_at <= 0
    ) {
      throw new AuthDomainError('MFA_CHALLENGE_FAILED');
    }

    return {
      id: result.id,
      expiresAt: result.expires_at,
    };
  }

  async verify(data: VerifyMfaData): Promise<Session> {
    const client =
      this.supabaseService.createAuthenticatedAuthClient(
        data.accessToken,
      );

    const { data: result, error } = await client.auth.mfa.verify({
      factorId: data.factorId,
      challengeId: data.challengeId,
      code: data.code,
    });

    if (error) {
      throw mapSupabaseAuthError(error, 'verifyMfa');
    }

    if (!result) {
      throw new AuthDomainError('MFA_VERIFICATION_FAILED');
    }

    return mapSupabaseMfaSession(result);
  }

  async listFactors(
    accessToken: string,
  ): Promise<readonly MfaFactor[]> {
    const client =
      this.supabaseService.createAuthenticatedAuthClient(
        accessToken,
      );

    const { data, error } = await client.auth.mfa.listFactors();

    if (error) {
      throw error;
    }

    if (!data) {
      throw new Error('Missing MFA factors response');
    }

    const factors: MfaFactor[] = [];

    for (const factor of data.all) {
      if (factor.factor_type !== 'totp') {
        continue;
      }

      if (
        factor.status !== 'verified' &&
        factor.status !== 'unverified'
      ) {
        continue;
      }

      factors.push({
        id: factor.id,
        type: 'totp',
        status: factor.status,
        friendlyName: factor.friendly_name ?? null,
      });
    }

    return factors;
  }

  async getAssuranceLevel(
    accessToken: string,
  ): Promise<MfaAssurance> {
    const client =
      this.supabaseService.createAuthenticatedAuthClient(
        accessToken,
      );

    const { data, error } =
      await client.auth.mfa.getAuthenticatorAssuranceLevel(
        accessToken,
      );

    if (error) {
      throw error;
    }

    if (
      !data ||
      !this.isAssuranceLevel(data.currentLevel) ||
      !this.isAssuranceLevel(data.nextLevel)
    ) {
      throw new AuthDomainError('INVALID_ACCESS_TOKEN');
    }

    return {
      currentLevel: data.currentLevel,
      nextLevel: data.nextLevel,
    };
  }

  private isAssuranceLevel(
    level: unknown,
  ): level is AuthAssuranceLevel {
    return level === 'aal1' || level === 'aal2';
  }
}