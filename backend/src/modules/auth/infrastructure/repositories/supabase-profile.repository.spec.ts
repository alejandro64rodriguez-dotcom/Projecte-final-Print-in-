import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../../../infrastructure/supabase/database.types.js';
import type { SupabaseService } from '../../../../infrastructure/supabase/supabase.service.js';
import { SupabaseProfileRepository } from './supabase-profile.repository.js';

describe('SupabaseProfileRepository', () => {
  const maybeSingle = vi.fn();
  const eq = vi.fn();
  const select = vi.fn();
  const from = vi.fn();

  const client = {
    from,
  } as unknown as SupabaseClient<Database>;

  const createUserClient = vi.fn(() => client);

  const supabaseService = {
    createUserClient,
  } as unknown as SupabaseService;

  let repository: SupabaseProfileRepository;

  const userId = 'test-user-id';
  const accessToken = 'test-access-token';

  const profile = {
    id: userId,
    first_name: 'John',
    last_name: 'Doe',
    role: 'user',
  };

  beforeEach(() => {
    vi.resetAllMocks();

    createUserClient.mockReturnValue(client);

    from.mockReturnValue({ select });
    select.mockReturnValue({ eq });
    eq.mockReturnValue({ maybeSingle });

    maybeSingle.mockResolvedValue({
      data: profile,
      error: null,
    });

    repository = new SupabaseProfileRepository(supabaseService);
  });

  describe('findById', () => {
    it('should create a user client with the provided access token', async () => {
      await repository.findById(userId, accessToken);

      expect(createUserClient)
        .toHaveBeenCalledExactlyOnceWith(accessToken);
    });

    it('should query the profiles table', async () => {
      await repository.findById(userId, accessToken);

      expect(from).toHaveBeenCalledExactlyOnceWith('profiles');
    });

    it('should select only the required profile fields', async () => {
      await repository.findById(userId, accessToken);

      expect(select).toHaveBeenCalledExactlyOnceWith(
        'id, first_name, last_name, role',
      );
    });

    it('should filter the profile by user ID', async () => {
      await repository.findById(userId, accessToken);

      expect(eq).toHaveBeenCalledExactlyOnceWith('id', userId);
    });

    it('should request at most one profile', async () => {
      await repository.findById(userId, accessToken);

      expect(maybeSingle).toHaveBeenCalledExactlyOnceWith();
    });

    it.each(['user', 'admin'] as const)(
      'should map a profile with the role %s',
      async (role) => {
        maybeSingle.mockResolvedValue({
          data: {
            ...profile,
            role,
          },
          error: null,
        });

        await expect(
          repository.findById(userId, accessToken),
        ).resolves.toEqual({
          id: userId,
          firstName: 'John',
          lastName: 'Doe',
          role,
        });
      },
    );

    it('should return null when the profile does not exist', async () => {
      maybeSingle.mockResolvedValue({
        data: null,
        error: null,
      });

      await expect(
        repository.findById(userId, accessToken),
      ).resolves.toBeNull();
    });

    it('should propagate database errors', async () => {
      const error = {
        code: '42501',
        message: 'Permission denied',
        details: '',
        hint: '',
      };

      maybeSingle.mockResolvedValue({
        data: null,
        error,
      });

      await expect(
        repository.findById(userId, accessToken),
      ).rejects.toBe(error);
    });

    it('should propagate unexpected connection errors', async () => {
      const error = new Error('Connection failed');

      maybeSingle.mockRejectedValueOnce(error);

      await expect(
        repository.findById(userId, accessToken),
      ).rejects.toBe(error);
    });

    it('should request a user client for every operation', async () => {
      await repository.findById(userId, 'first-token');
      await repository.findById(userId, 'second-token');

      expect(createUserClient).toHaveBeenCalledTimes(2);

      expect(createUserClient).toHaveBeenNthCalledWith(
        1,
        'first-token',
      );

      expect(createUserClient).toHaveBeenNthCalledWith(
        2,
        'second-token',
      );
    });
  });
});