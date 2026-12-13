import type { LoginPort } from '../ports/auth-provider.port.js';
import type { ProfileRepositoryPort } from '../ports/profile-repository.port.js';
import type { User } from '../../domain/entities/user.entity.js';
import type { Session } from '../../domain/entities/session.entity.js';
import { Email } from '../../domain/value-objects/email.vo.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

export interface LoginInput {
  readonly email: string;
  readonly password: string;
}

export interface LoginOutput {
  readonly user: User;
  readonly session: Session;
}

export class LoginUseCase {
  constructor(
    private readonly authProvider: LoginPort,
    private readonly profileRepository: ProfileRepositoryPort,
  ) {}

  async execute(input: LoginInput): Promise<LoginOutput> {
    const email = Email.create(input.email);

    if (!input.password) {
      throw new AuthDomainError('PASSWORD_REQUIRED');
    }

    const result = await this.authProvider.login({
      email: email.getValue(),
      password: input.password,
    });

    if (!result.emailVerified) {
      throw new AuthDomainError('EMAIL_NOT_VERIFIED');
    }

    const profile = await this.profileRepository.findById(
      result.userId,
      result.session.accessToken,
    );

    if (!profile || profile.id !== result.userId) {
      throw new AuthDomainError('PROFILE_NOT_FOUND');
    }

    return {
      user: {
        id: result.userId,
        email: result.email,
        firstName: profile.firstName,
        lastName: profile.lastName,
        role: profile.role,
        emailVerified: result.emailVerified,
      },
      session: result.session,
    };
  }
}