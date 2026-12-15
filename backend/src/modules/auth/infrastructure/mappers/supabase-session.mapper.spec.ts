import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Session as SupabaseSession } from '@supabase/supabase-js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';
import {
  mapSupabaseSession,
  mapSupabaseMfaSession,
} from './supabase-session.mapper.js';

describe('SupabaseSessionMapper', () => {
  const session = {
    access_token: 'access-token',
    refresh_token: 'refresh-token',
    expires_at: 1800003600,
    expires_in: 3600,
    token_type: 'bearer',
  } as SupabaseSession;

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('mapSupabaseSession', () => {
    it('should map a Supabase session to a domain session', () => {
      expect(mapSupabaseSession(session)).toEqual({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        expiresAt: 1800003600,
      });
    });

    it.each([
      { access_token: '' },
      { refresh_token: '' },
      { expires_at: undefined },
      { expires_at: 0 },
    ])('should reject an invalid session: %j', (invalidData) => {
      expect(() =>
        mapSupabaseSession({
          ...session,
          ...invalidData,
        }),
      ).toThrow(new AuthDomainError('SESSION_EXPIRED'));
    });
  });

  describe('mapSupabaseMfaSession', () => {
    const mfaSession = {
      access_token: 'mfa-access-token',
      refresh_token: 'mfa-refresh-token',
      expires_in: 3600,
    };

    it('should map an MFA verification response to a domain session', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(1800000000000));

      expect(mapSupabaseMfaSession(mfaSession)).toEqual({
        accessToken: 'mfa-access-token',
        refreshToken: 'mfa-refresh-token',
        expiresAt: 1800003600,
      });
    });

    it('should calculate the expiration time in seconds', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(1800000000400));

      expect(mapSupabaseMfaSession(mfaSession).expiresAt).toBe(
        1800003600,
      );
    });

    it.each([
      { access_token: '' },
      { refresh_token: '' },
      { expires_in: 0 },
      { expires_in: -3600 },
      { expires_in: NaN },
      { expires_in: Infinity },
    ])('should reject an invalid MFA session: %j', (invalidData) => {
      expect(() =>
        mapSupabaseMfaSession({
          ...mfaSession,
          ...invalidData,
        }),
      ).toThrow(new AuthDomainError('SESSION_EXPIRED'));
    });
  });
});