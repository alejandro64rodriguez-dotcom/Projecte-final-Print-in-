import { describe, expect, it } from 'vitest';
import { LoginSecurityService } from './login-security.service.js';
import type { LoginSecurity } from '../entities/login-security.entity.js';

describe('LoginSecurityService', () => {
  const userId = 'user-123';
  const baseTime = new Date('2026-12-14T10:00:00.000Z');
  const minute = 60 * 1000;

  function timeAfter(minutes: number): Date {
    return new Date(baseTime.getTime() + minutes * minute);
  }

  function createLockedSecurity(): LoginSecurity {
    let security = LoginSecurityService.create(userId);

    for (let i = 0; i < 5; i++) {
      security = LoginSecurityService.registerFailedAttempt(
        security,
        timeAfter(i),
      );
    }

    return security;
  }

  describe('create', () => {
    it('should create an initial security state', () => {
      expect(LoginSecurityService.create(userId)).toEqual({
        userId,
        failedAttempts: 0,
        firstFailedAt: null,
        lockedUntil: null,
      });
    });
  });

  describe('isLocked', () => {
    it('should return false for a new security state', () => {
      const security = LoginSecurityService.create(userId);

      expect(
        LoginSecurityService.isLocked(security, baseTime),
      ).toBe(false);
    });

    it('should return true during an active lock', () => {
      const security = createLockedSecurity();

      expect(
        LoginSecurityService.isLocked(security, timeAfter(10)),
      ).toBe(true);
    });

    it('should return true immediately before expiration', () => {
      const security = createLockedSecurity();
      const now = new Date(timeAfter(19).getTime() - 1);

      expect(
        LoginSecurityService.isLocked(security, now),
      ).toBe(true);
    });

    it('should return false at the exact expiration time', () => {
      const security = createLockedSecurity();

      expect(
        LoginSecurityService.isLocked(security, timeAfter(19)),
      ).toBe(false);
    });

    it('should return false after lock expiration', () => {
      const security = createLockedSecurity();

      expect(
        LoginSecurityService.isLocked(security, timeAfter(20)),
      ).toBe(false);
    });
  });

  describe('registerFailedAttempt', () => {
    it('should register the first failed attempt', () => {
      const security = LoginSecurityService.create(userId);

      const result = LoginSecurityService.registerFailedAttempt(
        security,
        baseTime,
      );

      expect(result).toEqual({
        userId,
        failedAttempts: 1,
        firstFailedAt: baseTime,
        lockedUntil: null,
      });
    });

    it('should increment attempts within the attempt window', () => {
      const security = LoginSecurityService.registerFailedAttempt(
        LoginSecurityService.create(userId),
        baseTime,
      );

      const result = LoginSecurityService.registerFailedAttempt(
        security,
        timeAfter(5),
      );

      expect(result.failedAttempts).toBe(2);
      expect(result.firstFailedAt).toEqual(baseTime);
      expect(result.lockedUntil).toBeNull();
    });

    it('should not lock the account after four failed attempts', () => {
      let security = LoginSecurityService.create(userId);

      for (let i = 0; i < 4; i++) {
        security = LoginSecurityService.registerFailedAttempt(
          security,
          timeAfter(i),
        );
      }

      expect(security.failedAttempts).toBe(4);
      expect(security.lockedUntil).toBeNull();
    });

    it('should lock the account after five failed attempts', () => {
      const security = createLockedSecurity();

      expect(security.failedAttempts).toBe(5);
      expect(security.lockedUntil).toEqual(timeAfter(19));
    });

    it('should keep counting immediately before the window expires', () => {
      const security = LoginSecurityService.registerFailedAttempt(
        LoginSecurityService.create(userId),
        baseTime,
      );

      const now = new Date(timeAfter(15).getTime() - 1);

      const result = LoginSecurityService.registerFailedAttempt(
        security,
        now,
      );

      expect(result.failedAttempts).toBe(2);
      expect(result.firstFailedAt).toEqual(baseTime);
    });

    it('should reset attempts at the exact window expiration', () => {
      const security = LoginSecurityService.registerFailedAttempt(
        LoginSecurityService.create(userId),
        baseTime,
      );

      const result = LoginSecurityService.registerFailedAttempt(
        security,
        timeAfter(15),
      );

      expect(result.failedAttempts).toBe(1);
      expect(result.firstFailedAt).toEqual(timeAfter(15));
      expect(result.lockedUntil).toBeNull();
    });

    it('should reset attempts after the attempt window expires', () => {
      const security = LoginSecurityService.registerFailedAttempt(
        LoginSecurityService.create(userId),
        baseTime,
      );

      const result = LoginSecurityService.registerFailedAttempt(
        security,
        timeAfter(20),
      );

      expect(result.failedAttempts).toBe(1);
      expect(result.firstFailedAt).toEqual(timeAfter(20));
      expect(result.lockedUntil).toBeNull();
    });

    it('should not extend an active lock', () => {
      const security = createLockedSecurity();

      const result = LoginSecurityService.registerFailedAttempt(
        security,
        timeAfter(10),
      );

      expect(result).toEqual(security);
      expect(result.failedAttempts).toBe(5);
      expect(result.lockedUntil).toEqual(timeAfter(19));
    });

    it('should restart attempts when the lock expires', () => {
      const security = createLockedSecurity();

      const result = LoginSecurityService.registerFailedAttempt(
        security,
        timeAfter(19),
      );

      expect(result).toEqual({
        userId,
        failedAttempts: 1,
        firstFailedAt: timeAfter(19),
        lockedUntil: null,
      });
    });

    it('should restart attempts after an expired lock', () => {
      const security = createLockedSecurity();

      const result = LoginSecurityService.registerFailedAttempt(
        security,
        timeAfter(25),
      );

      expect(result.failedAttempts).toBe(1);
      expect(result.firstFailedAt).toEqual(timeAfter(25));
      expect(result.lockedUntil).toBeNull();
    });

    it('should not mutate the original security state', () => {
      const security = LoginSecurityService.create(userId);

      const result = LoginSecurityService.registerFailedAttempt(
        security,
        baseTime,
      );

      expect(result).not.toBe(security);
      expect(security.failedAttempts).toBe(0);
      expect(security.firstFailedAt).toBeNull();
      expect(security.lockedUntil).toBeNull();
    });
  });

  describe('reset', () => {
    it('should clear previous failed attempts', () => {
      const security = LoginSecurityService.registerFailedAttempt(
        LoginSecurityService.create(userId),
        baseTime,
      );

      expect(LoginSecurityService.reset(security)).toEqual({
        userId,
        failedAttempts: 0,
        firstFailedAt: null,
        lockedUntil: null,
      });
    });

    it('should remove an active lock', () => {
      const security = createLockedSecurity();

      const result = LoginSecurityService.reset(security);

      expect(result.failedAttempts).toBe(0);
      expect(result.firstFailedAt).toBeNull();
      expect(result.lockedUntil).toBeNull();
    });

    it('should preserve the user ID', () => {
      const security = createLockedSecurity();

      expect(
        LoginSecurityService.reset(security).userId,
      ).toBe(userId);
    });

    it('should not mutate the original locked state', () => {
      const security = createLockedSecurity();

      LoginSecurityService.reset(security);

      expect(security.failedAttempts).toBe(5);
      expect(security.lockedUntil).toEqual(timeAfter(19));
    });
  });
});