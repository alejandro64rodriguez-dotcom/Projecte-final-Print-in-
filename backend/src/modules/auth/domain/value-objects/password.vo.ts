import { AuthDomainError } from '../errors/auth-domain.error.js';

export class Password {
  private constructor(private readonly value: string) {}

  static create(value: string): Password {
    if (value.length < 15) {
      throw new AuthDomainError('PASSWORD_TOO_SHORT');
    }

    if (!/[A-Z]/.test(value)) {
      throw new AuthDomainError('PASSWORD_UPPERCASE_REQUIRED');
    }

    if (!/[a-z]/.test(value)) {
      throw new AuthDomainError('PASSWORD_LOWERCASE_REQUIRED');
    }

    if (!/[0-9]/.test(value)) {
      throw new AuthDomainError('PASSWORD_NUMBER_REQUIRED');
    }

    return new Password(value);
  }

  getValue(): string {
    return this.value;
  }
}