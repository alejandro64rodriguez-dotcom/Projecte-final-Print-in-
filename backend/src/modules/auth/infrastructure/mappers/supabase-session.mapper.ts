import type { Session as SupabaseSession } from '@supabase/supabase-js';
import type { Session } from '../../domain/entities/session.entity.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

interface SupabaseMfaSessionData {
  readonly access_token: string;
  readonly refresh_token: string;
  readonly expires_in: number;
}

export function mapSupabaseSession(session: SupabaseSession): Session {
  if (
    !session.access_token ||
    !session.refresh_token ||
    !session.expires_at
  ) {
    throw new AuthDomainError('SESSION_EXPIRED');
  }

  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresAt: session.expires_at,
  };
}

export function mapSupabaseMfaSession(
  session: SupabaseMfaSessionData,
): Session {
  if (
    !session.access_token ||
    !session.refresh_token ||
    !Number.isFinite(session.expires_in) ||
    session.expires_in <= 0
  ) {
    throw new AuthDomainError('SESSION_EXPIRED');
  }

  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresAt: Math.floor(Date.now() / 1000) + session.expires_in,
  };
}