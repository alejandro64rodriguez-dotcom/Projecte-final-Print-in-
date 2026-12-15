import 'reflect-metadata';

import { createHmac, randomUUID } from 'node:crypto';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { AppModule } from '../src/app.module.js';
import { SupabaseService } from '../src/infrastructure/supabase/supabase.service.js';

interface TestUser {
  id: string;
  email: string;
  password: string;
}

interface TestSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

function decodeBase32(secret: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const normalized = secret
    .toUpperCase()
    .replace(/[\s=]/g, '');

  let bits = '';

  for (const character of normalized) {
    const value = alphabet.indexOf(character);

    if (value === -1) {
      throw new Error('Invalid Base32 secret');
    }

    bits += value.toString(2).padStart(5, '0');
  }

  const bytes: number[] = [];

  for (let index = 0; index + 8 <= bits.length; index += 8) {
    bytes.push(
      Number.parseInt(bits.slice(index, index + 8), 2),
    );
  }

  return Buffer.from(bytes);
}

function generateTotp(secret: string): string {
  const key = decodeBase32(secret);
  const counter = Math.floor(Date.now() / 1000 / 30);

  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64BE(BigInt(counter));

  const digest = createHmac('sha1', key)
    .update(buffer)
    .digest();

  const offset = digest[digest.length - 1]! & 0x0f;

  const value =
    digest.readUInt32BE(offset) & 0x7fffffff;

  return String(value % 1000000).padStart(6, '0');
}

describe.runIf(
  process.env.RUN_SUPABASE_AUTH_E2E === 'true',
)('Auth Supabase integration', () => {
  let app: INestApplication;
  let supabaseService: SupabaseService;

  let adminClient: ReturnType<
    SupabaseService['createAdminClient']
  >;

  let primaryUser: TestUser;
  let secondaryUser: TestUser;
  let lockedUser: TestUser;
  let mfaUser: TestUser;

  const createdUserIds: string[] = [];

  async function createTestUser(
    prefix: string,
  ): Promise<TestUser> {
    const email =
      `printin-e2e-${prefix}-${randomUUID()}@example.com`;

    const password = 'SecureTestPassword2026!';

    const { data, error } =
      await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          first_name: 'Integration',
          last_name: 'Test',
        },
      });

    if (error || !data.user) {
      throw new Error(
        `Could not create test user: ${
          error?.code ?? 'UNKNOWN_ERROR'
        }`,
      );
    }

    createdUserIds.push(data.user.id);

    return {
      id: data.user.id,
      email,
      password,
    };
  }

  async function loginUser(
    user: TestUser,
  ): Promise<TestSession> {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: user.email,
        password: user.password,
      });

    expect(response.status).toBe(200);

    expect(
      typeof response.body.session?.accessToken,
    ).toBe('string');

    expect(
      typeof response.body.session?.refreshToken,
    ).toBe('string');

    return response.body.session as TestSession;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();

    const config = app.get(ConfigService);

    const supabaseUrl = config.getOrThrow<string>(
      'SUPABASE_URL',
    );

    const expectedHostname =
      'mllmviutydqcuqazozeb.supabase.co';

    const parsedUrl = new URL(supabaseUrl);

    if (
      parsedUrl.protocol !== 'https:' ||
      parsedUrl.hostname !== expectedHostname
    ) {
      throw new Error(
        'Integration tests must run against printin-dev',
      );
    }

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        validationError: {
          target: false,
          value: false,
        },
      }),
    );

    await app.init();

    supabaseService = app.get(SupabaseService);

    adminClient = supabaseService.createAdminClient();

    primaryUser = await createTestUser('primary');
    secondaryUser = await createTestUser('secondary');
    lockedUser = await createTestUser('locked');
    mfaUser = await createTestUser('mfa');
  }, 60000);

  afterAll(async () => {
    const cleanupFailures: string[] = [];

    try {
      if (adminClient) {
        for (const userId of createdUserIds) {
          try {
            const { error } =
              await adminClient.auth.admin.deleteUser(
                userId,
              );

            if (error) {
              cleanupFailures.push(userId);
            }
          } catch {
            cleanupFailures.push(userId);
          }
        }
      }
    } finally {
      await app?.close();
    }

    if (cleanupFailures.length > 0) {
      throw new Error(
        `Could not remove test users: ${
          cleanupFailures.join(', ')
        }`,
      );
    }
  }, 60000);

  describe('Profiles and database trigger', () => {
    it('should automatically create the user profile', async () => {
      const { data, error } = await adminClient
        .from('profiles')
        .select('id, first_name, last_name, role')
        .eq('id', primaryUser.id)
        .single();

      expect(error).toBeNull();

      expect(data).toMatchObject({
        id: primaryUser.id,
        first_name: 'Integration',
        last_name: 'Test',
        role: 'user',
      });
    });

    it('should assign the user role by default', async () => {
      const { data, error } = await adminClient
        .from('profiles')
        .select('role')
        .eq('id', secondaryUser.id)
        .single();

      expect(error).toBeNull();
      expect(data?.role).toBe('user');
    });
  });

  describe('Login and access tokens', () => {
    it('should authenticate a verified user', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: primaryUser.email,
          password: primaryUser.password,
        });

      expect(response.status).toBe(200);

      expect(response.body.user).toMatchObject({
        id: primaryUser.id,
        email: primaryUser.email,
        role: 'user',
      });

      expect(response.body.mfaRequirement).toBe('none');

      expect(
        typeof response.body.session.accessToken,
      ).toBe('string');

      expect(
        typeof response.body.session.refreshToken,
      ).toBe('string');

      expect(
        response.body.session.expiresAt,
      ).toBeGreaterThan(
        Math.floor(Date.now() / 1000),
      );
    });

    it('should return a valid Supabase access token', async () => {
      const session = await loginUser(primaryUser);

      const client = supabaseService.createAuthClient();

      const { data, error } =
        await client.auth.getUser(session.accessToken);

      expect(error).toBeNull();
      expect(data.user?.id).toBe(primaryUser.id);
    });

    it('should reject a malformed access token', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', 'Bearer invalid-token');

      expect(response.status).toBe(401);
    });

    it('should reject requests without an access token', async () => {
      await request(app.getHttpServer())
        .post('/auth/logout')
        .expect(401);
    });
  });

  describe('Login security', () => {
    it('should lock an account after five failed attempts', async () => {
      for (let attempt = 1; attempt <= 5; attempt++) {
        const response = await request(app.getHttpServer())
          .post('/auth/login')
          .send({
            email: lockedUser.email,
            password: 'IncorrectPassword2026!',
          });

        if (attempt < 5) {
          expect(response.status).toBe(401);

          expect(response.body.code).toBe(
            'INVALID_CREDENTIALS',
          );
        } else {
          expect([401, 429]).toContain(response.status);
        }
      }

      const { data, error } = await adminClient.rpc(
        'get_login_security',
        {
          p_email: lockedUser.email,
        },
      );

      expect(error).toBeNull();

      expect(data?.[0]?.failed_attempts).toBe(5);

      expect(
        Date.parse(data?.[0]?.locked_until ?? ''),
      ).toBeGreaterThan(Date.now());

      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: lockedUser.email,
          password: lockedUser.password,
        });

      expect(response.status).toBe(429);

      expect(response.body.code).toBe(
        'ACCOUNT_LOCKED',
      );
    }, 60000);
  });

  describe('Session lifecycle', () => {
    it('should refresh an authenticated session', async () => {
      const session = await loginUser(primaryUser);

      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({
          refreshToken: session.refreshToken,
        });

      expect(response.status).toBe(200);

      expect(
        typeof response.body.accessToken,
      ).toBe('string');

      expect(
        typeof response.body.refreshToken,
      ).toBe('string');

      const client = supabaseService.createAuthClient();

      const { data, error } = await client.auth.getUser(
        response.body.accessToken,
      );

      expect(error).toBeNull();
      expect(data.user?.id).toBe(primaryUser.id);
    });

    it('should revoke the session refresh token after logout', async () => {
      const session = await loginUser(primaryUser);

      await request(app.getHttpServer())
        .post('/auth/logout')
        .set(
          'Authorization',
          `Bearer ${session.accessToken}`,
        )
        .expect(204);

      const response = await request(app.getHttpServer())
        .post('/auth/refresh')
        .send({
          refreshToken: session.refreshToken,
        });

      expect(response.status).toBe(401);
    });
  });

  describe('Row Level Security', () => {
    it('should allow users to read their own profile', async () => {
      const session = await loginUser(primaryUser);

      const client = supabaseService.createUserClient(
        session.accessToken,
      );

      const { data, error } = await client
        .from('profiles')
        .select('id, role')
        .eq('id', primaryUser.id)
        .single();

      expect(error).toBeNull();

      expect(data).toMatchObject({
        id: primaryUser.id,
        role: 'user',
      });
    });

    it('should prevent users from reading other profiles', async () => {
      const session = await loginUser(primaryUser);

      const client = supabaseService.createUserClient(
        session.accessToken,
      );

      const { data, error } = await client
        .from('profiles')
        .select('id')
        .eq('id', secondaryUser.id);

      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    it('should allow users to update their own name', async () => {
      const session = await loginUser(primaryUser);

      const client = supabaseService.createUserClient(
        session.accessToken,
      );

      const { data, error } = await client
        .from('profiles')
        .update({
          first_name: 'Updated',
        })
        .eq('id', primaryUser.id)
        .select('first_name')
        .single();

      expect(error).toBeNull();
      expect(data?.first_name).toBe('Updated');
    });

    it('should prevent users from updating other profiles', async () => {
      const session = await loginUser(primaryUser);

      const client = supabaseService.createUserClient(
        session.accessToken,
      );

      const { data, error } = await client
        .from('profiles')
        .update({
          first_name: 'Unauthorized',
        })
        .eq('id', secondaryUser.id)
        .select('id');

      expect(error).toBeNull();
      expect(data).toEqual([]);

      const result = await adminClient
        .from('profiles')
        .select('first_name')
        .eq('id', secondaryUser.id)
        .single();

      expect(result.error).toBeNull();

      expect(result.data?.first_name).toBe(
        'Integration',
      );
    });

    it('should prevent users from promoting themselves to admin', async () => {
      const session = await loginUser(primaryUser);

      const client = supabaseService.createUserClient(
        session.accessToken,
      );

      const { error } = await client
        .from('profiles')
        .update({
          role: 'admin',
        })
        .eq('id', primaryUser.id);

      expect(error).not.toBeNull();
      expect(error?.code).toBe('42501');

      const result = await adminClient
        .from('profiles')
        .select('role')
        .eq('id', primaryUser.id)
        .single();

      expect(result.error).toBeNull();
      expect(result.data?.role).toBe('user');
    });

    it('should deny access to login security RPCs', async () => {
      const session = await loginUser(primaryUser);

      const client = supabaseService.createUserClient(
        session.accessToken,
      );

      const { error } = await client.rpc(
        'get_login_security',
        {
          p_email: primaryUser.email,
        },
      );

      expect(error).not.toBeNull();
      expect(error?.code).toBe('42501');
    });
  });

  describe('Multi-factor authentication', () => {
    it('should require MFA enrollment for administrators', async () => {
      const { error } = await adminClient
        .from('profiles')
        .update({
          role: 'admin',
        })
        .eq('id', secondaryUser.id);

      expect(error).toBeNull();

      try {
        const response = await request(app.getHttpServer())
          .post('/auth/login')
          .send({
            email: secondaryUser.email,
            password: secondaryUser.password,
          });

        expect(response.status).toBe(200);

        expect(response.body.user.role).toBe('admin');

        expect(response.body.mfaRequirement).toBe(
          'enrollment_required',
        );
      } finally {
        const result = await adminClient
          .from('profiles')
          .update({
            role: 'user',
          })
          .eq('id', secondaryUser.id);

        expect(result.error).toBeNull();
      }
    });

    it('should enroll, challenge and verify a real TOTP factor', async () => {
      const session = await loginUser(mfaUser);

      const authorization =
        `Bearer ${session.accessToken}`;

      const enrollment = await request(app.getHttpServer())
        .post('/auth/mfa/enroll')
        .set('Authorization', authorization);

      expect(enrollment.status).toBe(201);

      expect(
        typeof enrollment.body.factorId,
      ).toBe('string');

      expect(
        typeof enrollment.body.secret,
      ).toBe('string');

      expect(
        typeof enrollment.body.qrCode,
      ).toBe('string');

      const factorId = enrollment.body.factorId;

      const challenge = await request(app.getHttpServer())
        .post('/auth/mfa/challenge')
        .set('Authorization', authorization)
        .send({
          factorId,
        });

      expect(challenge.status).toBe(200);

      expect(
        typeof challenge.body.id,
      ).toBe('string');

      const code = generateTotp(
        enrollment.body.secret,
      );

      const verification = await request(
        app.getHttpServer(),
      )
        .post('/auth/mfa/verify')
        .set('Authorization', authorization)
        .send({
          factorId,
          challengeId: challenge.body.id,
          code,
        });

      expect(verification.status).toBe(200);

      expect(
        typeof verification.body.accessToken,
      ).toBe('string');

      const verifiedSession =
        verification.body as TestSession;

      const client =
        supabaseService.createAuthenticatedAuthClient(
          verifiedSession.accessToken,
        );

      const { data, error } =
        await client.auth.mfa.getAuthenticatorAssuranceLevel(
          verifiedSession.accessToken,
        );

      expect(error).toBeNull();
      expect(data?.currentLevel).toBe('aal2');
      expect(data?.nextLevel).toBe('aal2');
    }, 60000);

    it('should require MFA verification on subsequent logins', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: mfaUser.email,
          password: mfaUser.password,
        });

      expect(response.status).toBe(200);

      expect(response.body.mfaRequirement).toBe(
        'verification_required',
      );
    });
  });
});