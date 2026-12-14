import type { LoginPort, LoginResult } from '../ports/auth-provider.port.js';
import type { ProfileRepositoryPort } from '../ports/profile-repository.port.js';
import type { LoginSecurityRepositoryPort } from '../ports/login-security-repository.port.js';
import type { User } from '../../domain/entities/user.entity.js';
import type { Session } from '../../domain/entities/session.entity.js';
import { Email } from '../../domain/value-objects/email.vo.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';
import { LoginSecurityService } from '../../domain/services/login-security.service.js';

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
    private readonly loginSecurityRepository: LoginSecurityRepositoryPort,
  ) {}

  async execute(input: LoginInput): Promise<LoginOutput> {
    const email = Email.create(input.email);
    const normalizedEmail = email.getValue();

    if (!input.password) {
      throw new AuthDomainError('PASSWORD_REQUIRED');
    }

    const security =
      await this.loginSecurityRepository.findByEmail(normalizedEmail);

    if (security && LoginSecurityService.isLocked(security, new Date())) {
      throw new AuthDomainError('ACCOUNT_LOCKED');
    }

    let result: LoginResult;

    try {
      result = await this.authProvider.login({
        email: normalizedEmail,
        password: input.password,
      });
    } catch (error) {
      if (
        error instanceof AuthDomainError &&
        error.code === 'INVALID_CREDENTIALS'
      ) {
        const failedAttempt =
          await this.loginSecurityRepository.registerFailedAttempt(
            normalizedEmail,
            new Date(),
          );

        if (
          failedAttempt &&
          LoginSecurityService.isLocked(
            failedAttempt.security,
            new Date(),
          )
        ) {
          throw new AuthDomainError('ACCOUNT_LOCKED');
        }
      }

      throw error;
    }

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

    await this.loginSecurityRepository.reset(result.userId);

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