import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../../../../infrastructure/supabase/supabase.service.js';
import type {
  LoginPort,
  LoginUserData,
  LoginResult,
  RefreshSessionPort,
  LogoutPort,
} from '../../application/ports/auth-provider.port.js';
import type { Session } from '../../domain/entities/session.entity.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';
import { mapSupabaseSession } from '../mappers/supabase-session.mapper.js';

@Injectable()
export class SupabaseSessionAdapter
  implements LoginPort, RefreshSessionPort, LogoutPort
{
  constructor(
    private readonly supabaseService: SupabaseService,
  ) {}

  async login(data: LoginUserData): Promise<LoginResult> {
    const client = this.supabaseService.createAuthClient();

    const { data: result, error } =
      await client.auth.signInWithPassword({
        email: data.email,
        password: data.password,
      });

    if (error) {
      if (error.code === 'invalid_credentials') {
        throw new AuthDomainError('INVALID_CREDENTIALS');
      }

      if (error.code === 'email_not_confirmed') {
        throw new AuthDomainError('EMAIL_NOT_VERIFIED');
      }

      throw error;
    }

    if (!result.user || !result.session || !result.user.email) {
      throw new AuthDomainError('INVALID_CREDENTIALS');
    }

    return {
      userId: result.user.id,
      email: result.user.email,
      emailVerified: Boolean(result.user.email_confirmed_at),
      session: mapSupabaseSession(result.session),
    };
  }

  async refreshSession(refreshToken: string): Promise<Session> {
    const client = this.supabaseService.createAuthClient();

    const { data, error } = await client.auth.refreshSession({
      refresh_token: refreshToken,
    });

    if (error) {
      if (error.code === 'refresh_token_not_found') {
        throw new AuthDomainError('INVALID_REFRESH_TOKEN');
      }

      if (
        error.code === 'refresh_token_already_used' ||
        error.code === 'session_not_found'
      ) {
        throw new AuthDomainError('SESSION_REVOKED');
      }

      if (error.code === 'session_expired') {
        throw new AuthDomainError('SESSION_EXPIRED');
      }

      throw error;
    }

    if (!data.session) {
      throw new AuthDomainError('INVALID_REFRESH_TOKEN');
    }

    return mapSupabaseSession(data.session);
  }

  async logout(accessToken: string): Promise<void> {
    const client = this.supabaseService.createAdminClient();

    const { error } = await client.auth.admin.signOut(
      accessToken,
      'local',
    );

    if (error) {
      throw error;
    }
  }
}