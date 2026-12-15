import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types.js';

@Injectable()
export class SupabaseService {
  private readonly url: string;
  private readonly publishableKey: string;
  private readonly secretKey: string;

  private readonly statelessAuth = {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  } as const;

  constructor(config: ConfigService) {
    this.url = config.getOrThrow<string>('SUPABASE_URL');
    this.publishableKey = config.getOrThrow<string>('SUPABASE_PUBLISHABLE_KEY');
    this.secretKey = config.getOrThrow<string>('SUPABASE_SECRET_KEY');
  }

  createAuthClient(): SupabaseClient<Database> {
    return createClient<Database>(this.url, this.publishableKey, {
      auth: this.statelessAuth,
    });
  }

  createUserClient(accessToken: string): SupabaseClient<Database> {
    return createClient<Database>(this.url, this.publishableKey, {
      accessToken: async () => accessToken,
    });
  }

  createAuthenticatedAuthClient(accessToken: string): SupabaseClient<Database> {
    return createClient<Database>(this.url, this.publishableKey, {
      auth: this.statelessAuth,
      global: {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    });
  }

  createAdminClient(): SupabaseClient<Database> {
    return createClient<Database>(this.url, this.secretKey, {
      auth: this.statelessAuth,
    });
  }
}