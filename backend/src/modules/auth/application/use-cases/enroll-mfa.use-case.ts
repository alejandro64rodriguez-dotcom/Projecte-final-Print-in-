import type { EnrollMfaPort } from '../ports/mfa-provider.port.js';
import type { MfaEnrollment } from '../../domain/entities/mfa.entity.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

export interface EnrollMfaInput {
  readonly accessToken: string;
}

export class EnrollMfaUseCase {
  constructor(private readonly mfaProvider: EnrollMfaPort) {}

  async execute(input: EnrollMfaInput): Promise<MfaEnrollment> {
    if (!input.accessToken.trim()) {
      throw new AuthDomainError('INVALID_ACCESS_TOKEN');
    }

    return this.mfaProvider.enroll({
      accessToken: input.accessToken,
      friendlyName: 'Printin',
    });
  }
}