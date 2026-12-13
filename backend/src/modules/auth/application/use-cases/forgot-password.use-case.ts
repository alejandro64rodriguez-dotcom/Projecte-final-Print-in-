import type { ForgotPasswordPort } from '../ports/auth-provider.port.js';
import { Email } from '../../domain/value-objects/email.vo.js';

export class ForgotPasswordUseCase {
  constructor(private readonly authProvider: ForgotPasswordPort) {}

  async execute(value: string): Promise<void> {
    const email = Email.create(value);

    await this.authProvider.forgotPassword(email.getValue());
  }
}