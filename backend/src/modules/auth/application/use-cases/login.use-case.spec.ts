import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mocked } from 'vitest';
import { LoginUseCase } from './login.use-case.js';
import type { LoginInput } from './login.use-case.js';
import type { LoginPort, LoginResult } from '../ports/auth-provider.port.js';
import type { ProfileRepositoryPort, UserProfile } from '../ports/profile-repository.port.js';
import type { LoginSecurityRepositoryPort } from '../ports/login-security-repository.port.js';
import type { MfaAssurancePort } from '../ports/mfa-provider.port.js';
import type { LoginSecurity } from '../../domain/entities/login-security.entity.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

describe('LoginUseCase', () => {
  let useCase: LoginUseCase;
  let authProvider: Mocked<LoginPort>;
  let profileRepository: Mocked<ProfileRepositoryPort>;
  let loginSecurityRepository: Mocked<LoginSecurityRepositoryPort>;
  let mfaProvider: Mocked<MfaAssurancePort>;

  const now = new Date('2026-12-14T10:00:00.000Z');

  const validInput: LoginInput = {
    email: 'user@example.com',
    password: 'PrintinPassword2026',
  };

  const loginResult: LoginResult = {
    userId: 'user-123',
    email: 'user@example.com',
    emailVerified: true,
    session: {
      accessToken: 'test-access-token',
      refreshToken: 'test-refresh-token',
      expiresAt: 1800000000,
    },
  };

  const profile: UserProfile = {
    id: 'user-123',
    firstName: 'Usuario',
    lastName: 'Prueba',
    role: 'user',
  };

  const availableSecurity: LoginSecurity = {
    userId: 'user-123',
    failedAttempts: 0,
    firstFailedAt: null,
    lockedUntil: null,
  };

  const lockedSecurity: LoginSecurity = {
    userId: 'user-123',
    failedAttempts: 5,
    firstFailedAt: new Date('2026-12-14T09:55:00.000Z'),
    lockedUntil: new Date('2026-12-14T10:10:00.000Z'),
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);

    authProvider = {
      login: vi.fn<LoginPort['login']>()
        .mockResolvedValue(loginResult),
    };

    profileRepository = {
      findById: vi.fn<ProfileRepositoryPort['findById']>()
        .mockResolvedValue(profile),
    };

    loginSecurityRepository = {
      findByEmail: vi.fn<LoginSecurityRepositoryPort['findByEmail']>()
        .mockResolvedValue(availableSecurity),

      registerFailedAttempt:
        vi.fn<LoginSecurityRepositoryPort['registerFailedAttempt']>()
          .mockResolvedValue({
            security: {
              ...availableSecurity,
              failedAttempts: 1,
              firstFailedAt: now,
            },
            newlyLocked: false,
          }),

      reset: vi.fn<LoginSecurityRepositoryPort['reset']>()
        .mockResolvedValue(undefined),
    };

    mfaProvider = {
      getAssuranceLevel:
        vi.fn<MfaAssurancePort['getAssuranceLevel']>()
          .mockResolvedValue({
            currentLevel: 'aal1',
            nextLevel: 'aal1',
          }),
    };

    useCase = new LoginUseCase(
      authProvider,
      profileRepository,
      loginSecurityRepository,
      mfaProvider,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('authentication', () => {
    it('should log in a user with valid credentials', async () => {
      const result = await useCase.execute(validInput);

      expect(result).toEqual({
        user: {
          id: loginResult.userId,
          email: loginResult.email,
          firstName: profile.firstName,
          lastName: profile.lastName,
          role: profile.role,
          emailVerified: true,
        },
        session: loginResult.session,
        mfaRequirement: 'none',
      });

      expect(authProvider.login).toHaveBeenCalledExactlyOnceWith(
        validInput,
      );
    });

    it('should normalize the email before login', async () => {
      await useCase.execute({
        ...validInput,
        email: '  USER@EXAMPLE.COM  ',
      });

      expect(authProvider.login).toHaveBeenCalledWith({
        email: 'user@example.com',
        password: validInput.password,
      });

      expect(loginSecurityRepository.findByEmail).toHaveBeenCalledWith(
        'user@example.com',
      );
    });

    it('should reject an invalid email', async () => {
      await expect(
        useCase.execute({
          ...validInput,
          email: 'invalid-email',
        }),
      ).rejects.toMatchObject({
        code: 'INVALID_EMAIL',
      });

      expect(authProvider.login).not.toHaveBeenCalled();
      expect(profileRepository.findById).not.toHaveBeenCalled();
      expect(loginSecurityRepository.findByEmail).not.toHaveBeenCalled();
    });

    it('should reject an empty password', async () => {
      await expect(
        useCase.execute({
          ...validInput,
          password: '',
        }),
      ).rejects.toMatchObject({
        code: 'PASSWORD_REQUIRED',
      });

      expect(authProvider.login).not.toHaveBeenCalled();
      expect(profileRepository.findById).not.toHaveBeenCalled();
      expect(loginSecurityRepository.findByEmail).not.toHaveBeenCalled();
    });

    it('should not enforce password creation rules during login', async () => {
      await useCase.execute({
        ...validInput,
        password: 'old-password',
      });

      expect(authProvider.login).toHaveBeenCalledWith({
        email: validInput.email,
        password: 'old-password',
      });
    });

    it('should preserve the original password', async () => {
      const password = '  PrintinPassword2026  ';

      await useCase.execute({
        ...validInput,
        password,
      });

      expect(authProvider.login).toHaveBeenCalledWith({
        email: validInput.email,
        password,
      });
    });

    it('should reject invalid credentials', async () => {
      authProvider.login.mockRejectedValueOnce(
        new AuthDomainError('INVALID_CREDENTIALS'),
      );

      await expect(
        useCase.execute(validInput),
      ).rejects.toMatchObject({
        code: 'INVALID_CREDENTIALS',
      });

      expect(profileRepository.findById).not.toHaveBeenCalled();
    });

    it('should reject an unverified email', async () => {
      authProvider.login.mockResolvedValueOnce({
        ...loginResult,
        emailVerified: false,
      });

      await expect(
        useCase.execute(validInput),
      ).rejects.toMatchObject({
        code: 'EMAIL_NOT_VERIFIED',
      });

      expect(profileRepository.findById).not.toHaveBeenCalled();
      expect(loginSecurityRepository.reset).not.toHaveBeenCalled();
    });

    it('should retrieve the profile using the user ID and access token', async () => {
      await useCase.execute(validInput);

      expect(
        profileRepository.findById,
      ).toHaveBeenCalledExactlyOnceWith(
        loginResult.userId,
        loginResult.session.accessToken,
      );
    });

    it('should reject a missing profile', async () => {
      profileRepository.findById.mockResolvedValueOnce(null);

      await expect(
        useCase.execute(validInput),
      ).rejects.toMatchObject({
        code: 'PROFILE_NOT_FOUND',
      });

      expect(loginSecurityRepository.reset).not.toHaveBeenCalled();
    });

    it('should reject a profile belonging to another user', async () => {
      profileRepository.findById.mockResolvedValueOnce({
        ...profile,
        id: 'another-user',
      });

      await expect(
        useCase.execute(validInput),
      ).rejects.toMatchObject({
        code: 'PROFILE_NOT_FOUND',
      });

      expect(loginSecurityRepository.reset).not.toHaveBeenCalled();
    });

    it('should retrieve the administrator role from the profile', async () => {
      profileRepository.findById.mockResolvedValueOnce({
        ...profile,
        role: 'admin',
      });

      const result = await useCase.execute(validInput);

      expect(result.user.role).toBe('admin');
    });

    it('should propagate authentication provider errors', async () => {
      const error = new Error('Authentication provider unavailable');

      authProvider.login.mockRejectedValueOnce(error);

      await expect(useCase.execute(validInput)).rejects.toBe(error);

      expect(profileRepository.findById).not.toHaveBeenCalled();

      expect(
        loginSecurityRepository.registerFailedAttempt,
      ).not.toHaveBeenCalled();
    });

    it('should propagate profile repository errors', async () => {
      const error = new Error('Profile repository unavailable');

      profileRepository.findById.mockRejectedValueOnce(error);

      await expect(useCase.execute(validInput)).rejects.toBe(error);

      expect(loginSecurityRepository.reset).not.toHaveBeenCalled();
    });
  });

  describe('account lockout', () => {
    it('should check the security state before authentication', async () => {
      await useCase.execute(validInput);

      expect(
        loginSecurityRepository.findByEmail,
      ).toHaveBeenCalledExactlyOnceWith(validInput.email);

      expect(
        loginSecurityRepository.findByEmail,
      ).toHaveBeenCalledBefore(authProvider.login);
    });

    it('should reject a locked account before authentication', async () => {
      loginSecurityRepository.findByEmail
        .mockResolvedValueOnce(lockedSecurity);

      await expect(
        useCase.execute(validInput),
      ).rejects.toMatchObject({
        code: 'ACCOUNT_LOCKED',
      });

      expect(authProvider.login).not.toHaveBeenCalled();
      expect(profileRepository.findById).not.toHaveBeenCalled();
    });

    it('should not register additional attempts during an active lock', async () => {
      loginSecurityRepository.findByEmail
        .mockResolvedValueOnce(lockedSecurity);

      await expect(
        useCase.execute(validInput),
      ).rejects.toMatchObject({
        code: 'ACCOUNT_LOCKED',
      });

      expect(
        loginSecurityRepository.registerFailedAttempt,
      ).not.toHaveBeenCalled();

      expect(loginSecurityRepository.reset).not.toHaveBeenCalled();
    });

    it('should allow authentication after the lock expires', async () => {
      vi.setSystemTime(new Date('2026-12-14T10:11:00.000Z'));

      loginSecurityRepository.findByEmail
        .mockResolvedValueOnce(lockedSecurity);

      await useCase.execute(validInput);

      expect(authProvider.login).toHaveBeenCalledOnce();
    });

    it('should allow authentication at the exact lock expiration time', async () => {
      vi.setSystemTime(new Date('2026-12-14T10:10:00.000Z'));

      loginSecurityRepository.findByEmail
        .mockResolvedValueOnce(lockedSecurity);

      await useCase.execute(validInput);

      expect(authProvider.login).toHaveBeenCalledOnce();
    });

    it('should allow authentication when no security record exists', async () => {
      loginSecurityRepository.findByEmail.mockResolvedValueOnce(null);

      await useCase.execute(validInput);

      expect(authProvider.login).toHaveBeenCalledOnce();
    });

    it('should register an attempt when credentials are invalid', async () => {
      authProvider.login.mockRejectedValueOnce(
        new AuthDomainError('INVALID_CREDENTIALS'),
      );

      await expect(
        useCase.execute(validInput),
      ).rejects.toMatchObject({
        code: 'INVALID_CREDENTIALS',
      });

      expect(
        loginSecurityRepository.registerFailedAttempt,
      ).toHaveBeenCalledExactlyOnceWith(validInput.email, now);

      expect(loginSecurityRepository.reset).not.toHaveBeenCalled();
    });

    it('should register failed attempts using the normalized email', async () => {
      authProvider.login.mockRejectedValueOnce(
        new AuthDomainError('INVALID_CREDENTIALS'),
      );

      await expect(
        useCase.execute({
          ...validInput,
          email: '  USER@EXAMPLE.COM  ',
        }),
      ).rejects.toMatchObject({
        code: 'INVALID_CREDENTIALS',
      });

      expect(
        loginSecurityRepository.registerFailedAttempt,
      ).toHaveBeenCalledWith('user@example.com', now);
    });

    it('should reject authentication when a failed attempt triggers a lock', async () => {
      authProvider.login.mockRejectedValueOnce(
        new AuthDomainError('INVALID_CREDENTIALS'),
      );

      loginSecurityRepository.registerFailedAttempt
        .mockResolvedValueOnce({
          security: lockedSecurity,
          newlyLocked: true,
        });

      await expect(
        useCase.execute(validInput),
      ).rejects.toMatchObject({
        code: 'ACCOUNT_LOCKED',
      });

      expect(profileRepository.findById).not.toHaveBeenCalled();
      expect(loginSecurityRepository.reset).not.toHaveBeenCalled();
    });

    it('should reject authentication when another request has locked the account', async () => {
      authProvider.login.mockRejectedValueOnce(
        new AuthDomainError('INVALID_CREDENTIALS'),
      );

      loginSecurityRepository.registerFailedAttempt
        .mockResolvedValueOnce({
          security: lockedSecurity,
          newlyLocked: false,
        });

      await expect(
        useCase.execute(validInput),
      ).rejects.toMatchObject({
        code: 'ACCOUNT_LOCKED',
      });
    });

    it('should preserve the invalid credentials error for an unknown account', async () => {
      loginSecurityRepository.findByEmail.mockResolvedValueOnce(null);

      loginSecurityRepository.registerFailedAttempt
        .mockResolvedValueOnce(null);

      authProvider.login.mockRejectedValueOnce(
        new AuthDomainError('INVALID_CREDENTIALS'),
      );

      await expect(
        useCase.execute(validInput),
      ).rejects.toMatchObject({
        code: 'INVALID_CREDENTIALS',
      });
    });

    it('should not register failed attempts for other domain errors', async () => {
      authProvider.login.mockRejectedValueOnce(
        new AuthDomainError('EMAIL_NOT_VERIFIED'),
      );

      await expect(
        useCase.execute(validInput),
      ).rejects.toMatchObject({
        code: 'EMAIL_NOT_VERIFIED',
      });

      expect(
        loginSecurityRepository.registerFailedAttempt,
      ).not.toHaveBeenCalled();
    });

    it('should reset security after successful authentication', async () => {
      await useCase.execute(validInput);

      expect(
        loginSecurityRepository.reset,
      ).toHaveBeenCalledExactlyOnceWith(loginResult.userId);

      expect(
        loginSecurityRepository.registerFailedAttempt,
      ).not.toHaveBeenCalled();
    });

    it('should reset security after validating the profile', async () => {
      await useCase.execute(validInput);

      expect(
        profileRepository.findById,
      ).toHaveBeenCalledBefore(loginSecurityRepository.reset);
    });

    it('should propagate security lookup errors', async () => {
      const error = new Error('Security repository unavailable');

      loginSecurityRepository.findByEmail.mockRejectedValueOnce(error);

      await expect(useCase.execute(validInput)).rejects.toBe(error);

      expect(authProvider.login).not.toHaveBeenCalled();
    });

    it('should propagate failed attempt registration errors', async () => {
      const error = new Error('Failed to register attempt');

      authProvider.login.mockRejectedValueOnce(
        new AuthDomainError('INVALID_CREDENTIALS'),
      );

      loginSecurityRepository.registerFailedAttempt
        .mockRejectedValueOnce(error);

      await expect(useCase.execute(validInput)).rejects.toBe(error);

      expect(loginSecurityRepository.reset).not.toHaveBeenCalled();
    });

    it('should propagate security reset errors', async () => {
      const error = new Error('Failed to reset security state');

      loginSecurityRepository.reset.mockRejectedValueOnce(error);

      await expect(useCase.execute(validInput)).rejects.toBe(error);
    });
  });

  describe('multi-factor authentication', () => {
    it('should retrieve the assurance level using the access token', async () => {
      await useCase.execute(validInput);

      expect(
        mfaProvider.getAssuranceLevel,
      ).toHaveBeenCalledExactlyOnceWith(
        loginResult.session.accessToken,
      );
    });

    it('should not require MFA for a regular user without a verified factor', async () => {
      const result = await useCase.execute(validInput);

      expect(result.mfaRequirement).toBe('none');
    });

    it('should require MFA verification for a regular user with a verified factor', async () => {
      mfaProvider.getAssuranceLevel.mockResolvedValueOnce({
        currentLevel: 'aal1',
        nextLevel: 'aal2',
      });

      const result = await useCase.execute(validInput);

      expect(result.mfaRequirement).toBe('verification_required');
    });

    it('should not require additional verification for a regular user at AAL2', async () => {
      mfaProvider.getAssuranceLevel.mockResolvedValueOnce({
        currentLevel: 'aal2',
        nextLevel: 'aal2',
      });

      const result = await useCase.execute(validInput);

      expect(result.mfaRequirement).toBe('none');
    });

    it('should require MFA enrollment for an administrator without a verified factor', async () => {
      profileRepository.findById.mockResolvedValueOnce({
        ...profile,
        role: 'admin',
      });

      const result = await useCase.execute(validInput);

      expect(result.mfaRequirement).toBe('enrollment_required');
    });

    it('should require MFA verification for an administrator with a verified factor', async () => {
      profileRepository.findById.mockResolvedValueOnce({
        ...profile,
        role: 'admin',
      });

      mfaProvider.getAssuranceLevel.mockResolvedValueOnce({
        currentLevel: 'aal1',
        nextLevel: 'aal2',
      });

      const result = await useCase.execute(validInput);

      expect(result.mfaRequirement).toBe('verification_required');
    });

    it('should not require additional verification for an administrator at AAL2', async () => {
      profileRepository.findById.mockResolvedValueOnce({
        ...profile,
        role: 'admin',
      });

      mfaProvider.getAssuranceLevel.mockResolvedValueOnce({
        currentLevel: 'aal2',
        nextLevel: 'aal2',
      });

      const result = await useCase.execute(validInput);

      expect(result.mfaRequirement).toBe('none');
    });

    it('should retrieve the assurance level after validating the profile', async () => {
      await useCase.execute(validInput);

      expect(
        profileRepository.findById,
      ).toHaveBeenCalledBefore(mfaProvider.getAssuranceLevel);
    });

    it('should check MFA requirements before resetting login security', async () => {
      await useCase.execute(validInput);

      expect(
        mfaProvider.getAssuranceLevel,
      ).toHaveBeenCalledBefore(loginSecurityRepository.reset);
    });

    it('should not retrieve MFA assurance for a locked account', async () => {
      loginSecurityRepository.findByEmail.mockResolvedValueOnce(
        lockedSecurity,
      );

      await expect(
        useCase.execute(validInput),
      ).rejects.toMatchObject({
        code: 'ACCOUNT_LOCKED',
      });

      expect(mfaProvider.getAssuranceLevel).not.toHaveBeenCalled();
    });

    it('should not retrieve MFA assurance for invalid credentials', async () => {
      authProvider.login.mockRejectedValueOnce(
        new AuthDomainError('INVALID_CREDENTIALS'),
      );

      await expect(
        useCase.execute(validInput),
      ).rejects.toMatchObject({
        code: 'INVALID_CREDENTIALS',
      });

      expect(mfaProvider.getAssuranceLevel).not.toHaveBeenCalled();
    });

    it('should not retrieve MFA assurance for an unverified email', async () => {
      authProvider.login.mockResolvedValueOnce({
        ...loginResult,
        emailVerified: false,
      });

      await expect(
        useCase.execute(validInput),
      ).rejects.toMatchObject({
        code: 'EMAIL_NOT_VERIFIED',
      });

      expect(mfaProvider.getAssuranceLevel).not.toHaveBeenCalled();
    });

    it('should not retrieve MFA assurance for a missing profile', async () => {
      profileRepository.findById.mockResolvedValueOnce(null);

      await expect(
        useCase.execute(validInput),
      ).rejects.toMatchObject({
        code: 'PROFILE_NOT_FOUND',
      });

      expect(mfaProvider.getAssuranceLevel).not.toHaveBeenCalled();
    });

    it('should return the session when MFA enrollment is required', async () => {
      profileRepository.findById.mockResolvedValueOnce({
        ...profile,
        role: 'admin',
      });

      const result = await useCase.execute(validInput);

      expect(result.session).toEqual(loginResult.session);
      expect(result.mfaRequirement).toBe('enrollment_required');
    });

    it('should return the session when MFA verification is required', async () => {
      mfaProvider.getAssuranceLevel.mockResolvedValueOnce({
        currentLevel: 'aal1',
        nextLevel: 'aal2',
      });

      const result = await useCase.execute(validInput);

      expect(result.session).toEqual(loginResult.session);
      expect(result.mfaRequirement).toBe('verification_required');
    });

    it('should propagate MFA provider errors', async () => {
      const error = new Error('MFA provider unavailable');

      mfaProvider.getAssuranceLevel.mockRejectedValueOnce(error);

      await expect(useCase.execute(validInput)).rejects.toBe(error);

      expect(loginSecurityRepository.reset).not.toHaveBeenCalled();
    });
  });
});