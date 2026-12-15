import type { MfaAssurance } from '../entities/mfa.entity.js';
import type { User } from '../entities/user.entity.js';
import { AuthDomainError } from '../errors/auth-domain.error.js';

export type MfaRequirement =
  | 'none'
  | 'enrollment_required'
  | 'verification_required';

export class MfaPolicyService {
  static getRequirement(
    role: User['role'],
    assurance: MfaAssurance,
  ): MfaRequirement {
    if (
      assurance.currentLevel === 'aal2' &&
      assurance.nextLevel === 'aal1'
    ) {
      throw new AuthDomainError('SESSION_REVOKED');
    }

    if (assurance.currentLevel === 'aal2') {
      return 'none';
    }

    if (assurance.nextLevel === 'aal2') {
      return 'verification_required';
    }

    if (role === 'admin') {
      return 'enrollment_required';
    }

    return 'none';
  }
}