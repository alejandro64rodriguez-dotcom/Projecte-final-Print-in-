import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '../../domain/entities/user.entity.js';

export const ROLES_KEY = 'auth:roles';

export const Roles = (...roles: UserRole[]) =>
  SetMetadata(ROLES_KEY, roles);