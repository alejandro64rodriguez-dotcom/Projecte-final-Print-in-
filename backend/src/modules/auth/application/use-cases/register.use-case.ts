import type { RegisterPort } from '../ports/auth-provider.port.js';
import { Email } from '../../domain/value-objects/email.vo.js';
import { Password } from '../../domain/value-objects/password.vo.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

export interface RegisterInput {
  readonly email: string;
  readonly password: string;
  readonly confirmPassword: string;
  readonly firstName: string;
  readonly lastName: string;
}

export class RegisterUseCase {
  constructor(private readonly authProvider: RegisterPort) {}

  async execute(input: RegisterInput): Promise<void> {
    const firstName = input.firstName.trim();
    const lastName = input.lastName.trim();

    if (!firstName) {
      throw new AuthDomainError('FIRST_NAME_REQUIRED');
    }

    if (!lastName) {
      throw new AuthDomainError('LAST_NAME_REQUIRED');
    }

    const email = Email.create(input.email);
    const password = Password.create(input.password);

    if (input.password !== input.confirmPassword) {
      throw new AuthDomainError('PASSWORDS_DO_NOT_MATCH');
    }

    await this.authProvider.register({
      email: email.getValue(),
      password: password.getValue(),
      firstName,
      lastName,
    });
  }
}