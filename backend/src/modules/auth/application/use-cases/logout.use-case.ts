import type { LogoutPort } from '../ports/auth-provider.port.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

export class LogoutUseCase {
  constructor(private readonly authProvider: LogoutPort) {}

  async execute(accessToken: string): Promise<void> {
    if (!accessToken.trim()) {
      throw new AuthDomainError('INVALID_ACCESS_TOKEN');
    }

    await this.authProvider.logout(accessToken);
  }
}