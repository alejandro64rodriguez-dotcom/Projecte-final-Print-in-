import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../../../infrastructure/supabase/database.types.js';
import type { SupabaseService } from '../../../../infrastructure/supabase/supabase.service.js';
import { SupabaseLoginSecurityRepository } from './supabase-login-security.repository.js';

describe('SupabaseLoginSecurityRepository', () => {
  const rpc = vi.fn();

  const client = {
    rpc,
  } as unknown as SupabaseClient<Database>;

  const createAdminClient = vi.fn(() => client);

  const supabaseService = {
    createAdminClient,
  } as unknown as SupabaseService;

  let repository: SupabaseLoginSecurityRepository;

  const userId = 'test-user-id';
  const email = 'user@example.com';

  const now = new Date('2026-12-15T12:00:00.000Z');
  const firstFailedAt = '2026-12-15T11:55:00.000Z';
  const lockedUntil = '2026-12-15T12:15:00.000Z';

  const securityRow = {
    user_id: userId,
    failed_attempts: 3,
    first_failed_at: firstFailedAt,
    locked_until: null,
  };

  const providerError = {
    code: '42501',
    message: 'Permission denied',
    details: '',
    hint: '',
  };

  beforeEach(() => {
    vi.resetAllMocks();

    createAdminClient.mockReturnValue(client);

    rpc.mockResolvedValue({
      data: [securityRow],
      error: null,
    });

    repository = new SupabaseLoginSecurityRepository(
      supabaseService,
    );
  });

  describe('findByEmail', () => {
    it('should create an administrative client', async () => {
      await repository.findByEmail(email);

      expect(createAdminClient).toHaveBeenCalledTimes(1);
    });

    it('should call the correct RPC function', async () => {
      await repository.findByEmail(email);

      expect(rpc).toHaveBeenCalledExactlyOnceWith(
        'get_login_security',
        {
          p_email: email,
        },
      );
    });

    it('should map the security response to a domain entity', async () => {
      await expect(
        repository.findByEmail(email),
      ).resolves.toEqual({
        userId,
        failedAttempts: 3,
        firstFailedAt: new Date(firstFailedAt),
        lockedUntil: null,
      });
    });

    it('should map a locked account', async () => {
      rpc.mockResolvedValue({
        data: [
          {
            ...securityRow,
            failed_attempts: 5,
            locked_until: lockedUntil,
          },
        ],
        error: null,
      });

      await expect(
        repository.findByEmail(email),
      ).resolves.toEqual({
        userId,
        failedAttempts: 5,
        firstFailedAt: new Date(firstFailedAt),
        lockedUntil: new Date(lockedUntil),
      });
    });

    it('should map nullable timestamps', async () => {
      rpc.mockResolvedValue({
        data: [
          {
            user_id: userId,
            failed_attempts: 0,
            first_failed_at: null,
            locked_until: null,
          },
        ],
        error: null,
      });

      await expect(
        repository.findByEmail(email),
      ).resolves.toEqual({
        userId,
        failedAttempts: 0,
        firstFailedAt: null,
        lockedUntil: null,
      });
    });

    it('should return null when the user does not exist', async () => {
      rpc.mockResolvedValue({
        data: [],
        error: null,
      });

      await expect(
        repository.findByEmail(email),
      ).resolves.toBeNull();
    });

    it('should propagate database errors', async () => {
      rpc.mockResolvedValue({
        data: null,
        error: providerError,
      });

      await expect(
        repository.findByEmail(email),
      ).rejects.toBe(providerError);
    });

    it('should reject an unexpected null response', async () => {
      rpc.mockResolvedValue({
        data: null,
        error: null,
      });

      await expect(
        repository.findByEmail(email),
      ).rejects.toThrow();
    });
  });

  describe('registerFailedAttempt', () => {
    beforeEach(() => {
      rpc.mockResolvedValue({
        data: [
          {
            ...securityRow,
            newly_locked: false,
          },
        ],
        error: null,
      });
    });

    it('should create an administrative client', async () => {
      await repository.registerFailedAttempt(email, now);

      expect(createAdminClient).toHaveBeenCalledTimes(1);
    });

    it('should call the RPC with the email and ISO timestamp', async () => {
      await repository.registerFailedAttempt(email, now);

      expect(rpc).toHaveBeenCalledExactlyOnceWith(
        'register_failed_login_attempt',
        {
          p_email: email,
          p_now: now.toISOString(),
        },
      );
    });

    it('should map a failed attempt without locking the account', async () => {
      await expect(
        repository.registerFailedAttempt(email, now),
      ).resolves.toEqual({
        security: {
          userId,
          failedAttempts: 3,
          firstFailedAt: new Date(firstFailedAt),
          lockedUntil: null,
        },
        newlyLocked: false,
      });
    });

    it('should map a newly locked account', async () => {
      rpc.mockResolvedValue({
        data: [
          {
            ...securityRow,
            failed_attempts: 5,
            locked_until: lockedUntil,
            newly_locked: true,
          },
        ],
        error: null,
      });

      await expect(
        repository.registerFailedAttempt(email, now),
      ).resolves.toEqual({
        security: {
          userId,
          failedAttempts: 5,
          firstFailedAt: new Date(firstFailedAt),
          lockedUntil: new Date(lockedUntil),
        },
        newlyLocked: true,
      });
    });

    it('should distinguish an already locked account', async () => {
      rpc.mockResolvedValue({
        data: [
          {
            ...securityRow,
            failed_attempts: 5,
            locked_until: lockedUntil,
            newly_locked: false,
          },
        ],
        error: null,
      });

      const result =
        await repository.registerFailedAttempt(email, now);

      expect(result?.newlyLocked).toBe(false);
      expect(result?.security.lockedUntil).toEqual(
        new Date(lockedUntil),
      );
    });

    it('should return null when the user does not exist', async () => {
      rpc.mockResolvedValue({
        data: [],
        error: null,
      });

      await expect(
        repository.registerFailedAttempt(email, now),
      ).resolves.toBeNull();
    });

    it('should propagate database errors', async () => {
      rpc.mockResolvedValue({
        data: null,
        error: providerError,
      });

      await expect(
        repository.registerFailedAttempt(email, now),
      ).rejects.toBe(providerError);
    });

    it('should reject an unexpected null response', async () => {
      rpc.mockResolvedValue({
        data: null,
        error: null,
      });

      await expect(
        repository.registerFailedAttempt(email, now),
      ).rejects.toThrow();
    });
  });

  describe('reset', () => {
    beforeEach(() => {
      rpc.mockResolvedValue({
        data: null,
        error: null,
      });
    });

    it('should create an administrative client', async () => {
      await repository.reset(userId);

      expect(createAdminClient).toHaveBeenCalledTimes(1);
    });

    it('should call the correct reset RPC function', async () => {
      await repository.reset(userId);

      expect(rpc).toHaveBeenCalledExactlyOnceWith(
        'reset_login_security',
        {
          p_user_id: userId,
        },
      );
    });

    it('should return undefined after resetting security', async () => {
      await expect(
        repository.reset(userId),
      ).resolves.toBeUndefined();
    });

    it('should propagate database errors', async () => {
      rpc.mockResolvedValue({
        data: null,
        error: providerError,
      });

      await expect(
        repository.reset(userId),
      ).rejects.toBe(providerError);
    });
  });

  it('should request an administrative client for every operation', async () => {
    rpc
      .mockResolvedValueOnce({
        data: [securityRow],
        error: null,
      })
      .mockResolvedValueOnce({
        data: [
          {
            ...securityRow,
            newly_locked: false,
          },
        ],
        error: null,
      })
      .mockResolvedValueOnce({
        data: null,
        error: null,
      });

    await repository.findByEmail(email);
    await repository.registerFailedAttempt(email, now);
    await repository.reset(userId);

    expect(createAdminClient).toHaveBeenCalledTimes(3);
  });
});