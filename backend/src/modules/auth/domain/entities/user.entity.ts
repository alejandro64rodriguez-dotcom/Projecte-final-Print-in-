export type UserRole = 'user' | 'admin';

export interface User {
  readonly id: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly role: UserRole;
  readonly emailVerified: boolean;
}