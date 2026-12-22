import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../../../../infrastructure/supabase/supabase.service.js';
import type {
  RegisterPort,
  RegisterUserData,
  VerifyEmailPort,
  ResendVerificationEmailPort,
} from '../../application/ports/auth-provider.port.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

@Injectable()
export class SupabaseRegistrationAdapter
  implements RegisterPort, VerifyEmailPort, ResendVerificationEmailPort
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

    const { data, error } = await client.auth.verifyOtp({
      token_hash: tokenHash,
      type: 'email',
    });

    if (error) {
      if (error.code === 'otp_expired') {
        throw new AuthDomainError('INVALID_VERIFICATION_TOKEN');
      }

      throw error;
    }

    if (data.session) {
      const { error: logoutError } = await client.auth.signOut({
        scope: 'local',
      });

      if (logoutError) {
        throw logoutError;
      }
    }
  }

  async resendVerificationEmail(email: string): Promise<void> {
    const client = this.supabaseService.createAuthClient();

    const { error } = await client.auth.resend({
      type: 'signup',
      email,
    });

    if (error) {
      throw error;
    }
  }
}