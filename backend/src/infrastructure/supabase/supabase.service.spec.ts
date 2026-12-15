import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service.js';

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(),
}));

describe('SupabaseService', () => {
  let service: SupabaseService;
  let config: ConfigService;

  const url = 'https://test.supabase.co';
  const publishableKey = 'sb_publishable_test';
  const secretKey = 'sb_secret_test';

  const statelessAuth = {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  };

  beforeEach(() => {
    vi.resetAllMocks();

    vi.mocked(createClient).mockImplementation(
      () => ({}) as ReturnType<typeof createClient>,
      );

    config = new ConfigService({
      SUPABASE_URL: url,
      SUPABASE_PUBLISHABLE_KEY: publishableKey,
      SUPABASE_SECRET_KEY: secretKey,
    });

    service = new SupabaseService(config);
  });

  it('should initialize the service', () => {
    expect(service).toBeInstanceOf(SupabaseService);
  });

  it.each([
    'SUPABASE_URL',
    'SUPABASE_PUBLISHABLE_KEY',
    'SUPABASE_SECRET_KEY',
  ])('should throw when %s is missing', (key) => {
    vi.spyOn(config, 'getOrThrow').mockImplementation((property) => {
      if (property === key) {
        throw new Error(`Missing ${key}`);
      }

      return 'test-value';
    });

    expect(() => new SupabaseService(config)).toThrow();
  });

  it('should create an authentication client', () => {
    service.createAuthClient();

    expect(createClient).toHaveBeenCalledWith(
      url,
      publishableKey,
      {
        auth: statelessAuth,
      },
    );
  });

  it('should create a user client with the provided access token', async () => {
    const accessToken = 'test-access-token';

    service.createUserClient(accessToken);

    expect(createClient).toHaveBeenCalledWith(
      url,
      publishableKey,
      {
        accessToken: expect.any(Function),
      },
    );

    const options = vi.mocked(createClient).mock.calls[0][2];

    expect(await options?.accessToken?.()).toBe(accessToken);
  });

  it('should create an authenticated auth client with the provided access token', () => {
    const accessToken = 'test-access-token';

    service.createAuthenticatedAuthClient(accessToken);

    expect(createClient).toHaveBeenCalledWith(
      url,
      publishableKey,
      {
        auth: statelessAuth,
        global: {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      },
    );
  });

  it('should isolate authorization headers between authenticated auth clients', () => {
    service.createAuthenticatedAuthClient('first-token');
    service.createAuthenticatedAuthClient('second-token');

    expect(createClient).toHaveBeenNthCalledWith(
      1,
      url,
      publishableKey,
      {
        auth: statelessAuth,
        global: {
          headers: {
            Authorization: 'Bearer first-token',
          },
        },
      },
    );

    expect(createClient).toHaveBeenNthCalledWith(
      2,
      url,
      publishableKey,
      {
        auth: statelessAuth,
        global: {
          headers: {
            Authorization: 'Bearer second-token',
          },
        },
      },
    );
  });

  it('should create an administrative client', () => {
    service.createAdminClient();

    expect(createClient).toHaveBeenCalledWith(
      url,
      secretKey,
      {
        auth: statelessAuth,
      },
    );
  });

  it.each([
    'createAuthClient',
    'createUserClient',
    'createAuthenticatedAuthClient',
    'createAdminClient',
  ] as const)('should create independent clients with %s', (method) => {
    const first = service[method]('first-token');
    const second = service[method]('second-token');

    expect(createClient).toHaveBeenCalledTimes(2);
    expect(first).not.toBe(second);
  });
});