import type { ChallengeMfaPort } from '../ports/mfa-provider.port.js';
import type { MfaChallenge } from '../../domain/entities/mfa.entity.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

export interface ChallengeMfaInput {
  readonly accessToken: string;
  readonly factorId: string;
}

export class ChallengeMfaUseCase {
  constructor(private readonly mfaProvider: ChallengeMfaPort) {}

  async execute(input: ChallengeMfaInput): Promise<MfaChallenge> {
    if (!input.accessToken.trim()) {
      throw new AuthDomainError('INVALID_ACCESS_TOKEN');
    }

    if (!input.factorId.trim()) {
      throw new AuthDomainError('INVALID_MFA_FACTOR_ID');
    }

    return this.mfaProvider.challenge({
      accessToken: input.accessToken,
      factorId: input.factorId,
    });
  }
}