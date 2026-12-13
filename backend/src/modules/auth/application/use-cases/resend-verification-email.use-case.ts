import type { ResendVerificationEmailPort } from '../ports/auth-provider.port.js';
import { Email } from '../../domain/value-objects/email.vo.js';

export class ResendVerificationEmailUseCase {
  constructor(
    private readonly authProvider: ResendVerificationEmailPort,
  ) {}

  async execute(value: string): Promise<void> {
    const email = Email.create(value);

    await this.authProvider.resendVerificationEmail(email.getValue());
  }
}