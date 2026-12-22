import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../../../../infrastructure/supabase/supabase.service.js';
import type {
  RegisterPort,
  RegisterUserData,
  VerifyEmailPort,
} from '../../application/ports/auth-provider.port.js';

@Injectable()
export class SupabaseAuthAdapter
  implements RegisterPort, VerifyEmailPort
{
  constructor(
    private readonly supabaseService: SupabaseService,
  ) {}

  async register(data: RegisterUserData): Promise<void> {
    const client = this.supabaseService.createAuthClient();

    const { error } = await client.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: {
          first_name: data.firstName,
          last_name: data.lastName,
        },
      },
    });

    if (error) {
      throw error;
    }
  }

  async verifyEmail(tokenHash: string): Promise<void> {
    const client = this.supabaseService.createAuthClient();

    const { error } = await client.auth.verifyOtp({
      token_hash: tokenHash,
      type: 'email',
    });

    if (error) {
      throw error;
    }
  }
}