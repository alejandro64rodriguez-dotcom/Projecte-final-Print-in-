import type { Session } from '../../domain/entities/session.entity.js';

export interface SessionResponse {
  readonly accessToken: string;
  readonly expiresAt: number;
}

export function mapSessionResponse(
  session: Session,
): SessionResponse {
  return {
    accessToken: session.accessToken,
    expiresAt: session.expiresAt,
  };
}