import type { VerifyEmailPort } from '../ports/auth-provider.port.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

export class VerifyEmailUseCase {
  constructor(private readonly authProvider: VerifyEmailPort) {}

  async execute(tokenHash: string): Promise<void> {
    if (!tokenHash.trim()) {
      throw new AuthDomainError('INVALID_VERIFICATION_TOKEN');
    }

    await this.authProvider.verifyEmail(tokenHash);
  }
}