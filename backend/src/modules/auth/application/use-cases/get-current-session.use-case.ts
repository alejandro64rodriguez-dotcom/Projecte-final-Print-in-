import type {
  MfaAssurancePort,
  ListMfaFactorsPort,
} from '../ports/mfa-provider.port.js';

import type { User } from '../../domain/entities/user.entity.js';
import type { MfaFactor } from '../../domain/entities/mfa.entity.js';
import type { MfaRequirement } from '../../domain/services/mfa-policy.service.js';

import { MfaPolicyService } from '../../domain/services/mfa-policy.service.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

export interface GetCurrentSessionInput {
  readonly user: User;
  readonly accessToken: string;
}

export interface GetCurrentSessionOutput {
  readonly user: User;
  readonly mfaRequirement: MfaRequirement;
  readonly mfaFactors: readonly MfaFactor[];
}

export class GetCurrentSessionUseCase {
  constructor(
    private readonly mfaProvider:
      MfaAssurancePort & ListMfaFactorsPort,
  ) {}

  async execute(
    input: GetCurrentSessionInput,
  ): Promise<GetCurrentSessionOutput> {
    const { user, accessToken } = input;

    if (!accessToken.trim()) {
      throw new AuthDomainError(
        'INVALID_ACCESS_TOKEN',
      );
    }

    if (!user.emailVerified) {
      throw new AuthDomainError(
        'EMAIL_NOT_VERIFIED',
      );
    }

    const assurance =
      await this.mfaProvider.getAssuranceLevel(
        accessToken,
      );

    const mfaRequirement =
      MfaPolicyService.getRequirement(
        user.role,
        assurance,
      );

    const mfaFactors =
      mfaRequirement === 'verification_required'
        ? (
            await this.mfaProvider.listFactors(accessToken)
          ).filter(
            (factor) => factor.status === 'verified',
          )
        : [];

    return {
      user,
      mfaRequirement,
      mfaFactors,
    };
  }
}