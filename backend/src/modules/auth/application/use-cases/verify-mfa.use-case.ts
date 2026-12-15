import type { VerifyMfaPort } from '../ports/mfa-provider.port.js';
import type { Session } from '../../domain/entities/session.entity.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

export interface VerifyMfaInput {
  readonly accessToken: string;
  readonly factorId: string;
  readonly challengeId: string;
  readonly code: string;
}

export class VerifyMfaUseCase {
  constructor(private readonly mfaProvider: VerifyMfaPort) {}

  async execute(input: VerifyMfaInput): Promise<Session> {
    if (!input.accessToken.trim()) {
      throw new AuthDomainError('INVALID_ACCESS_TOKEN');
    }

    if (!input.factorId.trim()) {
      throw new AuthDomainError('INVALID_MFA_FACTOR_ID');
    }

    if (!input.challengeId.trim()) {
      throw new AuthDomainError('INVALID_MFA_CHALLENGE_ID');
    }

    if (!/^[0-9]{6}$/.test(input.code) || input.code.length !== 6) {
      throw new AuthDomainError('INVALID_MFA_CODE');
    }

    return this.mfaProvider.verify({
      accessToken: input.accessToken,
      factorId: input.factorId,
      challengeId: input.challengeId,
      code: input.code,
    });
  }
}