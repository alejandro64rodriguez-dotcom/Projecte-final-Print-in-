import { beforeEach, describe, expect, it } from 'vitest';
import {
  ForbiddenException,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CsrfGuard } from './csrf.guard.js';

describe('CsrfGuard', () => {
  let guard: CsrfGuard;

  const frontendOrigin = 'http://localhost:3000';

  function createContext(
    headers: Record<string, string | string[] | undefined>,
  ): ExecutionContext {
    return {
      switchToHttp: () => ({
        getRequest: () => ({ headers }),
      }),
    } as unknown as ExecutionContext;
  }

  beforeEach(() => {
    guard = new CsrfGuard(
      new ConfigService({
        FRONTEND_URL: frontendOrigin,
      }),
    );
  });

  it('should allow requests with a trusted origin and CSRF header', () => {
    const context = createContext({
      origin: frontendOrigin,
      'x-csrf-protection': '1',
    });

    expect(guard.canActivate(context)).toBe(true);
  });

  it('should reject requests without an origin', () => {
    const context = createContext({
      'x-csrf-protection': '1',
    });

    expect(() => guard.canActivate(context)).toThrow(
      ForbiddenException,
    );
  });

  it.each([
    'https://malicious.example.com',
    'http://localhost:3001',
    'https://localhost:3000',
    'http://localhost:3000.attacker.com',
    'null',
    '',
  ])('should reject an untrusted origin: %s', (origin) => {
    const context = createContext({
      origin,
      'x-csrf-protection': '1',
    });

    expect(() => guard.canActivate(context)).toThrow(
      'CSRF_VALIDATION_FAILED',
    );
  });

  it('should reject requests without the CSRF header', () => {
    const context = createContext({
      origin: frontendOrigin,
    });

    expect(() => guard.canActivate(context)).toThrow(
      'CSRF_VALIDATION_FAILED',
    );
  });

  it.each(['', '0', 'true', 'invalid', '1, 1'])(
    'should reject an invalid CSRF header: %s',
    (header) => {
      const context = createContext({
        origin: frontendOrigin,
        'x-csrf-protection': header,
      });

      expect(() => guard.canActivate(context)).toThrow(
        'CSRF_VALIDATION_FAILED',
      );
    },
  );

  it('should reject multiple CSRF header values', () => {
    const context = createContext({
      origin: frontendOrigin,
      'x-csrf-protection': ['1', '1'],
    });

    expect(() => guard.canActivate(context)).toThrow(
      ForbiddenException,
    );
  });

  it('should reject multiple origins', () => {
    const context = createContext({
      origin: [
        frontendOrigin,
        'https://malicious.example.com',
      ],
      'x-csrf-protection': '1',
    });

    expect(() => guard.canActivate(context)).toThrow(
      ForbiddenException,
    );
  });

  it('should support a production frontend origin', () => {
    const productionGuard = new CsrfGuard(
      new ConfigService({
        FRONTEND_URL: 'https://app.example.com',
      }),
    );

    const context = createContext({
      origin: 'https://app.example.com',
      'x-csrf-protection': '1',
    });

    expect(productionGuard.canActivate(context)).toBe(true);
  });
});