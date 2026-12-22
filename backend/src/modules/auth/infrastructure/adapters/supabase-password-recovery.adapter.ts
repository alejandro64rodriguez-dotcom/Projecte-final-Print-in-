import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../../../../infrastructure/supabase/supabase.service.js';
import type {
  ForgotPasswordPort,
  ResetPasswordPort,
  ResetPasswordData,
} from '../../application/ports/auth-provider.port.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

@Injectable()
export class SupabasePasswordRecoveryAdapter
  implements ForgotPasswordPort, ResetPasswordPort
{
  constructor(
    private readonly supabaseService: SupabaseService,
  ) {}

  async forgotPassword(email: string): Promise<void> {
    const client = this.supabaseService.createAuthClient();

    const { error } =
      await client.auth.resetPasswordForEmail(email);

    if (error) {
      if (error.code === 'user_not_found') {
        return;
      }

      if (
        error.code === 'over_email_send_rate_limit' ||
        error.code === 'over_request_rate_limit'
      ) {
        throw new AuthDomainError(
          'RECOVERY_RATE_LIMIT_EXCEEDED',
        );
      }

      throw error;
    }
  }

  async resetPassword(data: ResetPasswordData): Promise<void> {
    const client = this.supabaseService.createAuthClient();

    const { data: verification, error: verificationError } =
      await client.auth.verifyOtp({
        token_hash: data.tokenHash,
        type: 'recovery',
      });

    if (verificationError) {
      if (verificationError.code === 'otp_expired') {
        throw new AuthDomainError('INVALID_RECOVERY_TOKEN');
      }

      throw verificationError;
    }

    if (!verification.session) {
      throw new AuthDomainError('INVALID_RECOVERY_TOKEN');
    }

    const { error: updateError } = await client.auth.updateUser({
      password: data.password,
    });

    if (updateError) {
      await client.auth.signOut({ scope: 'local' });

      throw new AuthDomainError('PASSWORD_RESET_FAILED');
    }

    const { error: logoutError } = await client.auth.signOut({
      scope: 'global',
    });

    if (logoutError) {
      throw logoutError;
    }
  }
}