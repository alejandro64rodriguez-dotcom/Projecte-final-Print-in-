import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  CookieOptions,
  Request,
  Response,
} from 'express';
import { z } from 'zod';
import type { Session } from '../../domain/entities/session.entity.js';

const refreshCookieSchema = z.object({
  sessionId: z.uuid(),
  refreshToken: z.string().min(1),
  rememberUntil: z.number().int().positive().nullable(),
});

const jwtSessionSchema = z.object({
  session_id: z.uuid(),
});

export type RefreshCookiePayload = Readonly<
  z.infer<typeof refreshCookieSchema>
>;

@Injectable()
export class RefreshCookieService {
  private static readonly REMEMBER_DURATION_MS =
    30 * 24 * 60 * 60 * 1000;

  private readonly cookieName: string;
  private readonly cookieOptions: CookieOptions;

  constructor(config: ConfigService) {
    const isProduction =
      config.getOrThrow<string>('NODE_ENV') === 'production';

    this.cookieName = isProduction
      ? '__Secure-printin_refresh'
      : 'printin_refresh';

    this.cookieOptions = {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'strict',
      path: '/auth',
    };
  }

  issue(
    response: Pick<Response, 'cookie'>,
    session: Session,
    rememberMe = false,
  ): void {
    const sessionId = this.extractSessionId(
      session.accessToken,
    );

    const rememberUntil = rememberMe
      ? Date.now() + RefreshCookieService.REMEMBER_DURATION_MS
      : null;

    this.write(response, {
      sessionId,
      refreshToken: session.refreshToken,
      rememberUntil,
    });
  }

  read(
    request: Pick<Request, 'signedCookies'>,
  ): RefreshCookiePayload | null {
    const value: unknown =
      request.signedCookies?.[this.cookieName];

    if (typeof value !== 'string') {
      return null;
    }

    try {
      const result = refreshCookieSchema.safeParse(
        JSON.parse(value),
      );

      if (!result.success) {
        return null;
      }

      const payload = result.data;

      if (
        payload.rememberUntil !== null &&
        payload.rememberUntil <= Date.now()
      ) {
        return null;
      }

      return payload;
    } catch {
      return null;
    }
  }

  assertSameSession(
    accessToken: string,
    payload: RefreshCookiePayload,
  ): void {
    const sessionId = this.extractSessionId(accessToken);

    if (sessionId !== payload.sessionId) {
      throw new UnauthorizedException('INVALID_ACCESS_TOKEN');
    }
  }

  rotate(
    response: Pick<Response, 'cookie'>,
    session: Session,
    previous: RefreshCookiePayload,
  ): void {
    this.assertSameSession(
      session.accessToken,
      previous,
    );

    this.write(response, {
      sessionId: previous.sessionId,
      refreshToken: session.refreshToken,
      rememberUntil: previous.rememberUntil,
    });
  }

  clear(
    response: Pick<Response, 'clearCookie'>,
  ): void {
    response.clearCookie(
      this.cookieName,
      this.cookieOptions,
    );
  }

  private extractSessionId(accessToken: string): string {
    const parts = accessToken.split('.');
    const payload = parts[1];

    if (
      parts.length !== 3 ||
      !parts[0] ||
      !payload ||
      !parts[2] ||
      !/^[A-Za-z0-9_-]+$/.test(payload)
    ) {
      throw new UnauthorizedException('INVALID_ACCESS_TOKEN');
    }

    try {
      const decoded = Buffer.from(
        payload,
        'base64url',
      ).toString('utf8');

      const result = jwtSessionSchema.safeParse(
        JSON.parse(decoded),
      );

      if (!result.success) {
        throw new UnauthorizedException('INVALID_ACCESS_TOKEN');
      }

      return result.data.session_id;
    } catch {
      throw new UnauthorizedException('INVALID_ACCESS_TOKEN');
    }
  }

  private write(
    response: Pick<Response, 'cookie'>,
    payload: RefreshCookiePayload,
  ): void {
    const options: CookieOptions = {
      ...this.cookieOptions,
      signed: true,
    };

    if (payload.rememberUntil !== null) {
      const remainingTime =
        payload.rememberUntil - Date.now();

      if (remainingTime <= 0) {
        throw new UnauthorizedException('SESSION_EXPIRED');
      }

      options.maxAge = remainingTime;
    }

    response.cookie(
      this.cookieName,
      JSON.stringify(payload),
      options,
    );
  }
}