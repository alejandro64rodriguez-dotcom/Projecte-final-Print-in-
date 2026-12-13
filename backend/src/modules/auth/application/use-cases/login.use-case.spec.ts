import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginUseCase } from './login.use-case.js';
import type { LoginInput } from './login.use-case.js';
import type { LoginPort, LoginResult } from '../ports/auth-provider.port.js';
import type { ProfileRepositoryPort, UserProfile } from '../ports/profile-repository.port.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

describe('LoginUseCase', () => {
  let useCase: LoginUseCase;
  let authProvider: LoginPort;
  let profileRepository: ProfileRepositoryPort;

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

  beforeEach(() => {
    authProvider = {
      login: vi.fn().mockResolvedValue(loginResult),
    };

    profileRepository = {
      findById: vi.fn().mockResolvedValue(profile),
    };

    useCase = new LoginUseCase(authProvider, profileRepository);
  });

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
    vi.mocked(authProvider.login).mockRejectedValueOnce(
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
    vi.mocked(authProvider.login).mockResolvedValueOnce({
      ...loginResult,
      emailVerified: false,
    });

    await expect(
      useCase.execute(validInput),
    ).rejects.toMatchObject({
      code: 'EMAIL_NOT_VERIFIED',
    });

    expect(profileRepository.findById).not.toHaveBeenCalled();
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
    vi.mocked(profileRepository.findById).mockResolvedValueOnce(null);

    await expect(
      useCase.execute(validInput),
    ).rejects.toMatchObject({
      code: 'PROFILE_NOT_FOUND',
    });
  });

  it('should reject a profile belonging to another user', async () => {
    vi.mocked(profileRepository.findById).mockResolvedValueOnce({
      ...profile,
      id: 'another-user',
    });

    await expect(
      useCase.execute(validInput),
    ).rejects.toMatchObject({
      code: 'PROFILE_NOT_FOUND',
    });
  });

  it('should retrieve the administrator role from the profile', async () => {
    vi.mocked(profileRepository.findById).mockResolvedValueOnce({
      ...profile,
      role: 'admin',
    });

    const result = await useCase.execute(validInput);

    expect(result.user.role).toBe('admin');
  });

  it('should propagate authentication provider errors', async () => {
    const error = new Error('Authentication provider unavailable');

    vi.mocked(authProvider.login).mockRejectedValueOnce(error);

    await expect(useCase.execute(validInput)).rejects.toBe(error);

    expect(profileRepository.findById).not.toHaveBeenCalled();
  });

  it('should propagate profile repository errors', async () => {
    const error = new Error('Profile repository unavailable');

    vi.mocked(profileRepository.findById).mockRejectedValueOnce(error);

    await expect(useCase.execute(validInput)).rejects.toBe(error);
  });
});