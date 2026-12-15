import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../../../../infrastructure/supabase/supabase.service.js';
import type {
  LoginSecurityRepositoryPort,
  FailedAttemptResult,
} from '../../application/ports/login-security-repository.port.js';
import type { LoginSecurity } from '../../domain/entities/login-security.entity.js';

interface LoginSecurityRow {
  readonly user_id: string;
  readonly failed_attempts: number;
  readonly first_failed_at: string | null;
  readonly locked_until: string | null;
}

@Injectable()
export class SupabaseLoginSecurityRepository
  implements LoginSecurityRepositoryPort
{
  constructor(
    private readonly supabaseService: SupabaseService,
  ) {}

  async findByEmail(
    email: string,
  ): Promise<LoginSecurity | null> {
    const client = this.supabaseService.createAdminClient();

    const { data, error } = await client.rpc(
      'get_login_security',
      {
        p_email: email,
      },
    );

    if (error) {
      throw error;
    }

    if (!data) {
      throw new Error('Missing login security response');
    }

    const row = data[0];

    if (!row) {
      return null;
    }

    return this.mapSecurity(row);
  }

  async registerFailedAttempt(
    email: string,
    now: Date,
  ): Promise<FailedAttemptResult | null> {
    const client = this.supabaseService.createAdminClient();

    const { data, error } = await client.rpc(
      'register_failed_login_attempt',
      {
        p_email: email,
        p_now: now.toISOString(),
      },
    );

    if (error) {
      throw error;
    }

    if (!data) {
      throw new Error('Missing failed login attempt response');
    }

    const row = data[0];

    if (!row) {
      return null;
    }

    return {
      security: this.mapSecurity(row),
      newlyLocked: row.newly_locked,
    };
  }

  async reset(userId: string): Promise<void> {
    const client = this.supabaseService.createAdminClient();

    const { error } = await client.rpc(
      'reset_login_security',
      {
        p_user_id: userId,
      },
    );

    if (error) {
      throw error;
    }
  }

  private mapSecurity(
    row: LoginSecurityRow,
  ): LoginSecurity {
    return {
      userId: row.user_id,
      failedAttempts: row.failed_attempts,
      firstFailedAt: row.first_failed_at
        ? new Date(row.first_failed_at)
        : null,
      lockedUntil: row.locked_until
        ? new Date(row.locked_until)
        : null,
    };
  }
}