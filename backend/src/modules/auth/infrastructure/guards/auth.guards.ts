import {
  Injectable,
  Inject,
  ForbiddenException,
  UnauthorizedException,
  ServiceUnavailableException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';

import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

import { SupabaseService } from '../../../../infrastructure/supabase/supabase.service.js';
import { AUTH_TOKENS } from '../../../auth/auth.tokens.js';

import type { ProfileRepositoryPort } from '../../application/ports/profile-repository.port.js';
import type { MfaAssurancePort } from '../../application/ports/mfa-provider.port.js';
import type { User, UserRole } from '../../domain/entities/user.entity.js';

import { MfaPolicyService } from '../../domain/services/mfa-policy.service.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';
import { ROLES_KEY } from './roles.decorator.js';

export interface AuthenticatedUser {
  readonly user: User;
  readonly accessToken: string;
}

export interface AuthenticatedRequest extends Request {
  auth?: AuthenticatedUser;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(SupabaseService)
    private readonly supabaseService: SupabaseService,

    @Inject(AUTH_TOKENS.PROFILE_REPOSITORY)
    private readonly profileRepository: ProfileRepositoryPort,
  ) {}

  async canActivate(
    context: ExecutionContext,
  ): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();

    delete request.auth;

    const authorization = request.headers.authorization;

    const match = /^Bearer[ \t]+(\S+)$/i.exec(
      authorization ?? '',
    );

    const accessToken = match?.[1];

    if (!accessToken) {
      throw new UnauthorizedException(
        'INVALID_ACCESS_TOKEN',
      );
    }

    const client = this.supabaseService.createAuthClient();

    const { data, error } =
      await client.auth.getUser(accessToken);

    if (error) {
      if (
        error.status === 400 ||
        error.status === 401 ||
        error.status === 403 ||
        error.name === 'AuthSessionMissingError'
      ) {
        throw new UnauthorizedException(
          'INVALID_ACCESS_TOKEN',
        );
      }

      throw new ServiceUnavailableException(
        'AUTH_PROVIDER_UNAVAILABLE',
      );
    }

    if (!data.user) {
      throw new UnauthorizedException(
        'INVALID_ACCESS_TOKEN',
      );
    }

    if (
      !data.user.email ||
      !data.user.email_confirmed_at
    ) {
      throw new ForbiddenException(
        'EMAIL_NOT_VERIFIED',
      );
    }

    const profile = await this.profileRepository.findById(
      data.user.id,
      accessToken,
    );

    if (!profile || profile.id !== data.user.id) {
      throw new ForbiddenException(
        'PROFILE_NOT_FOUND',
      );
    }

    if (
      profile.role !== 'user' &&
      profile.role !== 'admin'
    ) {
      throw new ForbiddenException(
        'INSUFFICIENT_PERMISSIONS',
      );
    }

    request.auth = {
      accessToken,
      user: {
        id: data.user.id,
        email: data.user.email,
        firstName: profile.firstName,
        lastName: profile.lastName,
        role: profile.role,
        emailVerified: true,
      },
    };

    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,
  ) {}

  canActivate(
    context: ExecutionContext,
  ): boolean {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();

    if (!request.auth) {
      throw new UnauthorizedException(
        'INVALID_ACCESS_TOKEN',
      );
    }

    const requiredRoles =
      this.reflector.getAllAndOverride<
        readonly UserRole[]
      >(
        ROLES_KEY,
        [
          context.getHandler(),
          context.getClass(),
        ],
      );

    if (!requiredRoles?.length) {
      return true;
    }

    if (
      !requiredRoles.includes(
        request.auth.user.role,
      )
    ) {
      throw new ForbiddenException(
        'INSUFFICIENT_PERMISSIONS',
      );
    }

    return true;
  }
}

@Injectable()
export class MfaGuard implements CanActivate {
  constructor(
    @Inject(AUTH_TOKENS.MFA_PROVIDER)
    private readonly mfaProvider: MfaAssurancePort,
  ) {}

  async canActivate(
    context: ExecutionContext,
  ): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();

    if (!request.auth) {
      throw new UnauthorizedException(
        'INVALID_ACCESS_TOKEN',
      );
    }

    const { accessToken, user } = request.auth;

    try {
      const assurance =
        await this.mfaProvider.getAssuranceLevel(
          accessToken,
        );

      const requirement =
        MfaPolicyService.getRequirement(
          user.role,
          assurance,
        );

      if (requirement === 'enrollment_required') {
        throw new ForbiddenException(
          'MFA_ENROLLMENT_REQUIRED',
        );
      }

      if (requirement === 'verification_required') {
        throw new ForbiddenException(
          'MFA_REQUIRED',
        );
      }

      return true;
    } catch (error) {
      if (
        error instanceof AuthDomainError &&
        (
          error.code === 'SESSION_REVOKED' ||
          error.code === 'SESSION_EXPIRED' ||
          error.code === 'INVALID_ACCESS_TOKEN'
        )
      ) {
        throw new UnauthorizedException(error.code);
      }

      throw error;
    }
  }
}