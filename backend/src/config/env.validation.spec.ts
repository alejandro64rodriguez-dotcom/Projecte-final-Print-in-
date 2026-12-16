import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.validation.js';

describe('validateEnv', () => {
  const validConfig = {
    NODE_ENV: 'development',
    PORT: '3001',
    FRONTEND_URL: 'http://localhost:3000',
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
    SUPABASE_SECRET_KEY: 'sb_secret_test',
    AUTH_COOKIE_SECRET: 'a1'.repeat(32),
  };

  it('should accept a valid configuration', () => {
    expect(validateEnv(validConfig)).toEqual({
      ...validConfig,
      PORT: 3001,
    });
  });

  it.each(Object.keys(validConfig))(
    'should reject missing variable %s',
    (key) => {
      const config: Record<string, unknown> = {
        ...validConfig,
      };

      delete config[key];

      expect(() => validateEnv(config)).toThrow(key);
    },
  );

  it.each(['0', '-1', '65536', 'abc', '3000.5', ''])(
    'should reject invalid port %s',
    (port) => {
      expect(() =>
        validateEnv({ ...validConfig, PORT: port }),
      ).toThrow('PORT');
    },
  );

  it.each(['FRONTEND_URL', 'SUPABASE_URL'])(
    'should reject an invalid URL in %s',
    (key) => {
      expect(() =>
        validateEnv({
          ...validConfig,
          [key]: 'invalid-url',
        }),
      ).toThrow(key);
    },
  );

  it.each([
    '*',
    'ftp://localhost:3000',
    'https://example.com/login',
    'https://example.com?test=true',
    'https://example.com#fragment',
    'https://user:password@example.com',
  ])('should reject an invalid frontend origin: %s', (url) => {
    expect(() =>
      validateEnv({
        ...validConfig,
        FRONTEND_URL: url,
      }),
    ).toThrow('FRONTEND_URL');
  });

  it('should normalize the frontend origin', () => {
    expect(
      validateEnv({
        ...validConfig,
        FRONTEND_URL: 'http://localhost:3000/',
      }).FRONTEND_URL,
    ).toBe('http://localhost:3000');
  });

  it('should require HTTPS in production', () => {
    expect(() =>
      validateEnv({
        ...validConfig,
        NODE_ENV: 'production',
      }),
    ).toThrow('FRONTEND_URL');
  });

  it.each(['development', 'production', 'test'])(
    'should accept environment %s',
    (environment) => {
      expect(
        validateEnv({
          ...validConfig,
          NODE_ENV: environment,
          FRONTEND_URL: 'https://app.example.com',
        }).NODE_ENV,
      ).toBe(environment);
    },
  );

  it('should reject an invalid environment', () => {
    expect(() =>
      validateEnv({
        ...validConfig,
        NODE_ENV: 'invalid',
      }),
    ).toThrow('NODE_ENV');
  });

  it('should reject an invalid publishable key', () => {
    expect(() =>
      validateEnv({
        ...validConfig,
        SUPABASE_PUBLISHABLE_KEY: 'invalid-key',
      }),
    ).toThrow('SUPABASE_PUBLISHABLE_KEY');
  });

  it('should reject an invalid secret key', () => {
    expect(() =>
      validateEnv({
        ...validConfig,
        SUPABASE_SECRET_KEY: 'invalid-key',
      }),
    ).toThrow('SUPABASE_SECRET_KEY');
  });

  it.each([
    '',
    'short-secret',
    'a'.repeat(63),
    'a'.repeat(65),
    'g'.repeat(64),
  ])('should reject an invalid cookie secret', (secret) => {
    expect(() =>
      validateEnv({
        ...validConfig,
        AUTH_COOKIE_SECRET: secret,
      }),
    ).toThrow('AUTH_COOKIE_SECRET');
  });

  it('should not expose credentials in error messages', () => {
    const invalidSecret = 'sensitive-invalid-secret';

    const config = {
      ...validConfig,
      SUPABASE_SECRET_KEY: invalidSecret,
    };

    expect(() => validateEnv(config)).toThrow(
      'Invalid environment variables: SUPABASE_SECRET_KEY',
    );

    expect(() => validateEnv(config)).not.toThrow(
      invalidSecret,
    );

    expect(() => validateEnv(config)).not.toThrow(
      validConfig.SUPABASE_PUBLISHABLE_KEY,
    );
  });

  it('should not expose the cookie secret in error messages', () => {
    const invalidSecret = 'sensitive-cookie-secret';

    const config = {
      ...validConfig,
      AUTH_COOKIE_SECRET: invalidSecret,
    };

    expect(() => validateEnv(config)).toThrow(
      'Invalid environment variables: AUTH_COOKIE_SECRET',
    );

    expect(() => validateEnv(config)).not.toThrow(
      invalidSecret,
    );
  });
});