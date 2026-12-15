import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../../../infrastructure/supabase/database.types.js';
import type { SupabaseService } from '../../../../infrastructure/supabase/supabase.service.js';
import type { RegisterUserData } from '../../application/ports/auth-provider.port.js';
import { SupabaseAuthAdapter } from './supabase-auth.adapter.js';

describe('SupabaseAuthAdapter', () => {
  const signUp = vi.fn();
  const verifyOtp = vi.fn();

  const client = {
    auth: {
      signUp,
      verifyOtp,
    },
  } as unknown as SupabaseClient<Database>;

  const createAuthClient = vi.fn(() => client);

  const supabaseService = {
    createAuthClient,
  } as unknown as SupabaseService;

  let adapter: SupabaseAuthAdapter;

  const registerData: RegisterUserData = {
    email: 'user@example.com',
    password: 'SecurePassword2026',
    firstName: 'John',
    lastName: 'Doe',
  };

  const tokenHash = 'verification-token-hash';

  beforeEach(() => {
    vi.resetAllMocks();

    createAuthClient.mockReturnValue(client);

    signUp.mockResolvedValue({
      data: {
        user: { id: 'user-id' },
        session: null,
      },
      error: null,
    });

    verifyOtp.mockResolvedValue({
      data: {
        user: { id: 'user-id' },
        session: null,
      },
      error: null,
    });

    adapter = new SupabaseAuthAdapter(supabaseService);
  });

  describe('register', () => {
    it('should create an authentication client', async () => {
      await adapter.register(registerData);

      expect(createAuthClient).toHaveBeenCalledTimes(1);
    });

    it('should send the correct registration data', async () => {
      await adapter.register(registerData);

      expect(signUp).toHaveBeenCalledExactlyOnceWith({
        email: registerData.email,
        password: registerData.password,
        options: {
          data: {
            first_name: registerData.firstName,
            last_name: registerData.lastName,
          },
        },
      });
    });

    it('should not send a role during registration', async () => {
      await adapter.register(registerData);

      const registration = signUp.mock.calls[0][0];

      expect(registration.options.data).not.toHaveProperty('role');
    });

    it('should return undefined after successful registration', async () => {
      await expect(
        adapter.register(registerData),
      ).resolves.toBeUndefined();
    });

    it('should propagate authentication provider errors', async () => {
      const error = new Error('Registration failed');

      signUp.mockResolvedValue({
        data: {
          user: null,
          session: null,
        },
        error,
      });

      await expect(
        adapter.register(registerData),
      ).rejects.toBe(error);
    });

    it('should propagate unexpected connection errors', async () => {
      const error = new Error('Connection failed');

      signUp.mockRejectedValueOnce(error);

      await expect(
        adapter.register(registerData),
      ).rejects.toBe(error);
    });

    it('should request an authentication client for every registration', async () => {
      await adapter.register(registerData);
      await adapter.register(registerData);

      expect(createAuthClient).toHaveBeenCalledTimes(2);
      expect(signUp).toHaveBeenCalledTimes(2);
    });
  });

  describe('verifyEmail', () => {
    it('should create an authentication client', async () => {
      await adapter.verifyEmail(tokenHash);

      expect(createAuthClient).toHaveBeenCalledTimes(1);
    });

    it('should send the correct verification parameters', async () => {
      await adapter.verifyEmail(tokenHash);

      expect(verifyOtp).toHaveBeenCalledExactlyOnceWith({
        token_hash: tokenHash,
        type: 'email',
      });
    });

    it('should return undefined after successful verification', async () => {
      await expect(
        adapter.verifyEmail(tokenHash),
      ).resolves.toBeUndefined();
    });

    it('should propagate authentication provider errors', async () => {
      const error = new Error('Invalid or expired token');

      verifyOtp.mockResolvedValue({
        data: {
          user: null,
          session: null,
        },
        error,
      });

      await expect(
        adapter.verifyEmail(tokenHash),
      ).rejects.toBe(error);
    });

    it('should propagate unexpected connection errors', async () => {
      const error = new Error('Connection failed');

      verifyOtp.mockRejectedValueOnce(error);

      await expect(
        adapter.verifyEmail(tokenHash),
      ).rejects.toBe(error);
    });

    it('should request an authentication client for every verification', async () => {
      await adapter.verifyEmail(tokenHash);
      await adapter.verifyEmail(tokenHash);

      expect(createAuthClient).toHaveBeenCalledTimes(2);
      expect(verifyOtp).toHaveBeenCalledTimes(2);
    });
  });
});