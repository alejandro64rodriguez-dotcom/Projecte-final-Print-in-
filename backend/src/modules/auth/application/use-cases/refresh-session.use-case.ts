import type { RefreshSessionPort } from '../ports/auth-provider.port.js';
import type { Session } from '../../domain/entities/session.entity.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

export class RefreshSessionUseCase {
  constructor(private readonly authProvider: RefreshSessionPort) {}

  async execute(refreshToken: string): Promise<Session> {
    if (!refreshToken.trim()) {
      throw new AuthDomainError('INVALID_REFRESH_TOKEN');
    }

    return this.authProvider.refreshSession(refreshToken);
  }
}