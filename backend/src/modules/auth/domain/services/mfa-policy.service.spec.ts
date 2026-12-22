import { describe, expect, it } from 'vitest';
import { MfaPolicyService } from './mfa-policy.service.js';
import { AuthDomainError } from '../errors/auth-domain.error.js';

describe('MfaPolicyService', () => {
  describe('regular user', () => {
    it('should not require MFA when no verified factor exists', () => {
      const result = MfaPolicyService.getRequirement('user', {
        currentLevel: 'aal1',
        nextLevel: 'aal1',
      });

      expect(result).toBe('none');
    });

    it('should require verification when a verified factor exists', () => {
      const result = MfaPolicyService.getRequirement('user', {
        currentLevel: 'aal1',
        nextLevel: 'aal2',
      });

      expect(result).toBe('verification_required');
    });

    it('should not require additional verification at AAL2', () => {
      const result = MfaPolicyService.getRequirement('user', {
        currentLevel: 'aal2',
        nextLevel: 'aal2',
      });

      expect(result).toBe('none');
    });

    it('should reject an inconsistent assurance level', () => {
      expect(() =>
        MfaPolicyService.getRequirement('user', {
          currentLevel: 'aal2',
          nextLevel: 'aal1',
        }),
      ).toThrow(new AuthDomainError('SESSION_REVOKED'));
    });
  });

  describe('administrator', () => {
    it('should require MFA enrollment when no verified factor exists', () => {
      const result = MfaPolicyService.getRequirement('admin', {
        currentLevel: 'aal1',
        nextLevel: 'aal1',
      });

      expect(result).toBe('enrollment_required');
    });

    it('should require verification when a verified factor exists', () => {
      const result = MfaPolicyService.getRequirement('admin', {
        currentLevel: 'aal1',
        nextLevel: 'aal2',
      });

      expect(result).toBe('verification_required');
    });

    it('should not require additional verification at AAL2', () => {
      const result = MfaPolicyService.getRequirement('admin', {
        currentLevel: 'aal2',
        nextLevel: 'aal2',
      });

      expect(result).toBe('none');
    });

    it('should reject an inconsistent assurance level', () => {
      expect(() =>
        MfaPolicyService.getRequirement('admin', {
          currentLevel: 'aal2',
          nextLevel: 'aal1',
        }),
      ).toThrow(new AuthDomainError('SESSION_REVOKED'));
    });
  });
});