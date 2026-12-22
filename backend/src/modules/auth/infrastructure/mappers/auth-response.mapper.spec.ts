import { describe, expect, it } from 'vitest';
import type { Session } from '../../domain/entities/session.entity.js';
import { mapSessionResponse } from './auth-response.mapper.js';

describe('AuthResponseMapper', () => {
  const session: Session = Object.freeze({
    accessToken: 'test-access-token',
    refreshToken: 'test-refresh-token',
    expiresAt: 1800003600,
  });

  describe('mapSessionResponse', () => {
    it('should map a domain session to an HTTP response', () => {
      expect(mapSessionResponse(session)).toEqual({
        accessToken: 'test-access-token',
        expiresAt: 1800003600,
      });
    });

    it('should not expose the refresh token', () => {
      expect(
        mapSessionResponse(session),
      ).not.toHaveProperty('refreshToken');
    });

    it('should not expose the refresh token when serialized', () => {
      const response = mapSessionResponse(session);

      expect(JSON.stringify(response)).not.toContain(
        session.refreshToken,
      );
    });

    it('should not modify the original domain session', () => {
      mapSessionResponse(session);

      expect(session).toEqual({
        accessToken: 'test-access-token',
        refreshToken: 'test-refresh-token',
        expiresAt: 1800003600,
      });
    });

    it('should create an independent response object', () => {
      expect(mapSessionResponse(session)).not.toBe(session);
    });

    it('should not expose unexpected internal properties', () => {
      const extendedSession = {
        ...session,
        internalProperty: 'sensitive-information',
      };

      expect(mapSessionResponse(extendedSession)).toEqual({
        accessToken: session.accessToken,
        expiresAt: session.expiresAt,
      });
    });
  });
});