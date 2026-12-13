import type { UserRole } from '../../domain/entities/user.entity.js';

export interface UserProfile {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly role: UserRole;
}

export interface ProfileRepositoryPort {
  findById(userId: string, accessToken: string): Promise<UserProfile | null>;
}
