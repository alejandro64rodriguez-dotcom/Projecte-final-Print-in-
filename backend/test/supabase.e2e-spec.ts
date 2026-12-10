import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Test, type TestingModule } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { SupabaseModule } from '../src/infrastructure/supabase/supabase.module.js';
import { SupabaseService } from '../src/infrastructure/supabase/supabase.service.js';
import { validateEnv } from '../src/config/env.validation.js';

describe('Supabase integration', () => {
  let module: TestingModule;
  let service: SupabaseService;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          validate: validateEnv,
        }),
        SupabaseModule,
      ],
    }).compile();

    service = module.get(SupabaseService);
  });

  afterAll(async () => {
    await module?.close();
  });

  it('should inject SupabaseService correctly', () => {
    expect(service).toBeInstanceOf(SupabaseService);
  });

  it('should connect to Supabase with the administrative client', async () => {
    const client = service.createAdminClient();

    const { data, error } = await client
      .from('profiles')
      .select('id')
      .limit(1);

    expect(error).toBeNull();
    expect(data).not.toBeNull();
    expect(Array.isArray(data)).toBe(true);
  });

  it('should deny anonymous access to profiles', async () => {
    const client = service.createAuthClient();

    const { error } = await client
      .from('profiles')
      .select('id')
      .limit(1);

    expect(error).not.toBeNull();
    expect(error?.code).toBe('42501');
  });
});