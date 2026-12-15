import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthApiError } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../../../infrastructure/supabase/database.types.js';
import type { SupabaseService } from '../../../../infrastructure/supabase/supabase.service.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';
import { SupabaseMfaAdapter } from './supabase-mfa.adapter.js';

describe('SupabaseMfaAdapter', () => {
  const enroll = vi.fn();
  const challenge = vi.fn();
  const verify = vi.fn();
  const listFactors = vi.fn();
  const getAuthenticatorAssuranceLevel = vi.fn();

  const client = {
    auth: {
      mfa: {
        enroll,
        challenge,
        verify,
        listFactors,
        getAuthenticatorAssuranceLevel,
      },
    },
  } as unknown as SupabaseClient<Database>;

  const createAuthenticatedAuthClient = vi.fn(() => client);

  const supabaseService = {
    createAuthenticatedAuthClient,
  } as unknown as SupabaseService;

  let adapter: SupabaseMfaAdapter;

  const accessToken = 'test-access-token';
  const factorId = 'test-factor-id';
  const challengeId = 'test-challenge-id';

  const enrollData = {
    accessToken,
    friendlyName: 'Printin Authenticator',
  };

  const challengeData = {
    accessToken,
    factorId,
  };

  const verifyData = {
    accessToken,
    factorId,
    challengeId,
    code: '123456',
  };

  beforeEach(() => {
    vi.resetAllMocks();

    createAuthenticatedAuthClient.mockReturnValue(client);

    enroll.mockResolvedValue({
      data: {
        id: factorId,
        type: 'totp',
        totp: {
          qr_code: 'test-qr-code',
          secret: 'test-secret',
          uri: 'otpauth://totp/printin',
        },
      },
      error: null,
    });

    challenge.mockResolvedValue({
      data: {
        id: challengeId,
        type: 'totp',
        expires_at: 1800000000,
      },
      error: null,
    });

    verify.mockResolvedValue({
      data: {
        access_token: 'new-access-token',
        refresh_token: 'new-refresh-token',
        expires_in: 3600,
        token_type: 'bearer',
      },
      error: null,
    });

    listFactors.mockResolvedValue({
      data: {
        all: [
          {
            id: factorId,
            factor_type: 'totp',
            status: 'verified',
            friendly_name: 'Printin Authenticator',
          },
        ],
        totp: [],
        phone: [],
        webauthn: [],
        recovery_code: [],
      },
      error: null,
    });

    getAuthenticatorAssuranceLevel.mockResolvedValue({
      data: {
        currentLevel: 'aal1',
        nextLevel: 'aal2',
        currentAuthenticationMethods: [],
      },
      error: null,
    });

    adapter = new SupabaseMfaAdapter(supabaseService);
  });

  describe('enroll', () => {
    it('should create an authenticated client with the access token', async () => {
      await adapter.enroll(enrollData);

      expect(createAuthenticatedAuthClient)
        .toHaveBeenCalledExactlyOnceWith(accessToken);
    });

    it('should enroll a TOTP factor with the correct parameters', async () => {
      await adapter.enroll(enrollData);

      expect(enroll).toHaveBeenCalledExactlyOnceWith({
        factorType: 'totp',
        friendlyName: enrollData.friendlyName,
      });
    });

    it('should map the enrollment response to the domain entity', async () => {
      await expect(adapter.enroll(enrollData)).resolves.toEqual({
        factorId,
        qrCode: 'test-qr-code',
        secret: 'test-secret',
        uri: 'otpauth://totp/printin',
      });
    });

    it('should map factor limit errors', async () => {
      enroll.mockResolvedValue({
        data: null,
        error: new AuthApiError(
          'Too many factors',
          400,
          'too_many_enrolled_mfa_factors',
        ),
      });

      await expect(adapter.enroll(enrollData)).rejects.toEqual(
        new AuthDomainError('MFA_FACTOR_LIMIT_EXCEEDED'),
      );
    });

    it('should reject an empty enrollment response', async () => {
      enroll.mockResolvedValue({
        data: null,
        error: null,
      });

      await expect(adapter.enroll(enrollData)).rejects.toEqual(
        new AuthDomainError('MFA_ENROLLMENT_FAILED'),
      );
    });
  });

  describe('challenge', () => {
    it('should create an authenticated client with the access token', async () => {
      await adapter.challenge(challengeData);

      expect(createAuthenticatedAuthClient)
        .toHaveBeenCalledExactlyOnceWith(accessToken);
    });

    it('should send the correct factor identifier', async () => {
      await adapter.challenge(challengeData);

      expect(challenge).toHaveBeenCalledExactlyOnceWith({
        factorId,
      });
    });

    it('should map the challenge response to the domain entity', async () => {
      await expect(adapter.challenge(challengeData)).resolves.toEqual({
        id: challengeId,
        expiresAt: 1800000000,
      });
    });

    it('should map factor not found errors', async () => {
      challenge.mockResolvedValue({
        data: null,
        error: new AuthApiError(
          'Factor not found',
          404,
          'mfa_factor_not_found',
        ),
      });

      await expect(adapter.challenge(challengeData)).rejects.toEqual(
        new AuthDomainError('MFA_FACTOR_NOT_FOUND'),
      );
    });

    it('should reject an empty challenge response', async () => {
      challenge.mockResolvedValue({
        data: null,
        error: null,
      });

      await expect(adapter.challenge(challengeData)).rejects.toEqual(
        new AuthDomainError('MFA_CHALLENGE_FAILED'),
      );
    });
  });

  describe('verify', () => {
    it('should create an authenticated client with the access token', async () => {
      await adapter.verify(verifyData);

      expect(createAuthenticatedAuthClient)
        .toHaveBeenCalledExactlyOnceWith(accessToken);
    });

    it('should send the correct verification parameters', async () => {
      await adapter.verify(verifyData);

      expect(verify).toHaveBeenCalledExactlyOnceWith({
        factorId,
        challengeId,
        code: '123456',
      });
    });

    it('should return the new authenticated session', async () => {
      vi.useFakeTimers();

      try {
        vi.setSystemTime(new Date(1800000000000));

        await expect(adapter.verify(verifyData)).resolves.toEqual({
          accessToken: 'new-access-token',
          refreshToken: 'new-refresh-token',
          expiresAt: 1800003600,
        });
      } finally {
        vi.useRealTimers();
      }
    });

    it('should map expired challenge errors', async () => {
      verify.mockResolvedValue({
        data: null,
        error: new AuthApiError(
          'Challenge expired',
          400,
          'mfa_challenge_expired',
        ),
      });

      await expect(adapter.verify(verifyData)).rejects.toEqual(
        new AuthDomainError('MFA_CHALLENGE_EXPIRED'),
      );
    });

    it('should map verification failures', async () => {
      verify.mockResolvedValue({
        data: null,
        error: new AuthApiError(
          'Verification failed',
          400,
          'mfa_verification_failed',
        ),
      });

      await expect(adapter.verify(verifyData)).rejects.toEqual(
        new AuthDomainError('MFA_VERIFICATION_FAILED'),
      );
    });

    it('should reject an empty verification response', async () => {
      verify.mockResolvedValue({
        data: null,
        error: null,
      });

      await expect(adapter.verify(verifyData)).rejects.toEqual(
        new AuthDomainError('MFA_VERIFICATION_FAILED'),
      );
    });
  });

  describe('listFactors', () => {
    it('should create an authenticated client with the access token', async () => {
      await adapter.listFactors(accessToken);

      expect(createAuthenticatedAuthClient)
        .toHaveBeenCalledExactlyOnceWith(accessToken);
    });

    it('should request the registered factors', async () => {
      await adapter.listFactors(accessToken);

      expect(listFactors).toHaveBeenCalledExactlyOnceWith();
    });

    it('should map TOTP factors to domain entities', async () => {
      await expect(adapter.listFactors(accessToken)).resolves.toEqual([
        {
          id: factorId,
          type: 'totp',
          status: 'verified',
          friendlyName: 'Printin Authenticator',
        },
      ]);
    });

    it('should include unverified TOTP factors and exclude other factor types', async () => {
      listFactors.mockResolvedValue({
        data: {
          all: [
            {
              id: 'totp-factor',
              factor_type: 'totp',
              status: 'unverified',
            },
            {
              id: 'phone-factor',
              factor_type: 'phone',
              status: 'verified',
            },
          ],
        },
        error: null,
      });

      await expect(adapter.listFactors(accessToken)).resolves.toEqual([
        {
          id: 'totp-factor',
          type: 'totp',
          status: 'unverified',
          friendlyName: null,
        },
      ]);
    });

    it('should return an empty array when no factors exist', async () => {
      listFactors.mockResolvedValue({
        data: {
          all: [],
        },
        error: null,
      });

      await expect(adapter.listFactors(accessToken)).resolves.toEqual([]);
    });

    it('should propagate provider errors', async () => {
      const error = new AuthApiError(
        'Provider error',
        500,
        undefined,
      );

      listFactors.mockResolvedValue({
        data: null,
        error,
      });

      await expect(adapter.listFactors(accessToken)).rejects.toBe(error);
    });
  });

  describe('getAssuranceLevel', () => {
    it('should create an authenticated client with the access token', async () => {
      await adapter.getAssuranceLevel(accessToken);

      expect(createAuthenticatedAuthClient)
        .toHaveBeenCalledExactlyOnceWith(accessToken);
    });

    it('should explicitly provide the access token to Supabase', async () => {
      await adapter.getAssuranceLevel(accessToken);

      expect(getAuthenticatorAssuranceLevel)
        .toHaveBeenCalledExactlyOnceWith(accessToken);
    });

    it.each([
      ['aal1', 'aal1'],
      ['aal1', 'aal2'],
      ['aal2', 'aal2'],
      ['aal2', 'aal1'],
    ] as const)(
      'should map assurance levels %s and %s',
      async (currentLevel, nextLevel) => {
        getAuthenticatorAssuranceLevel.mockResolvedValue({
          data: {
            currentLevel,
            nextLevel,
          },
          error: null,
        });

        await expect(
          adapter.getAssuranceLevel(accessToken),
        ).resolves.toEqual({
          currentLevel,
          nextLevel,
        });
      },
    );

    it.each([
      { currentLevel: null, nextLevel: 'aal2' },
      { currentLevel: 'aal1', nextLevel: null },
      { currentLevel: null, nextLevel: null },
      { currentLevel: 'invalid', nextLevel: 'aal2' },
    ])('should reject invalid assurance levels: %j', async (data) => {
      getAuthenticatorAssuranceLevel.mockResolvedValue({
        data,
        error: null,
      });

      await expect(
        adapter.getAssuranceLevel(accessToken),
      ).rejects.toEqual(
        new AuthDomainError('INVALID_ACCESS_TOKEN'),
      );
    });

    it('should propagate provider errors', async () => {
      const error = new AuthApiError(
        'Provider error',
        500,
        undefined,
      );

      getAuthenticatorAssuranceLevel.mockResolvedValue({
        data: null,
        error,
      });

      await expect(
        adapter.getAssuranceLevel(accessToken),
      ).rejects.toBe(error);
    });
  });

  describe('client isolation', () => {
    it('should request a new authenticated client for every operation', async () => {
      await adapter.enroll(enrollData);
      await adapter.challenge(challengeData);
      await adapter.verify(verifyData);
      await adapter.listFactors(accessToken);
      await adapter.getAssuranceLevel(accessToken);

      expect(createAuthenticatedAuthClient).toHaveBeenCalledTimes(5);
    });
  });
});