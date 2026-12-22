import type { ResetPasswordPort } from '../ports/auth-provider.port.js';
import { Password } from '../../domain/value-objects/password.vo.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

export interface ResetPasswordInput {
  readonly tokenHash: string;
  readonly password: string;
  readonly confirmPassword: string;
}

export class ResetPasswordUseCase {
  constructor(private readonly authProvider: ResetPasswordPort) {}

  async execute(input: ResetPasswordInput): Promise<void> {
    if (!input.tokenHash.trim()) {
      throw new AuthDomainError('INVALID_RECOVERY_TOKEN');
    }

    const password = Password.create(input.password);

    if (input.password !== input.confirmPassword) {
      throw new AuthDomainError('PASSWORDS_DO_NOT_MATCH');
    }

    await this.authProvider.resetPassword({
      tokenHash: input.tokenHash,
      password: password.getValue(),
    });
  }
}