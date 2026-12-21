import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RegisterUseCase } from './register.use-case.js';
import type { RegisterInput } from './register.use-case.js';
import type { RegisterPort } from '../ports/auth-provider.port.js';
import { AuthDomainError } from '../../domain/errors/auth-domain.error.js';

describe('RegisterUseCase', () => {
  let useCase: RegisterUseCase;
  let authProvider: RegisterPort;

  const validInput: RegisterInput = {
    email: 'user@example.com',
    password: 'PrintinPassword2026',
    confirmPassword: 'PrintinPassword2026',
    firstName: 'Usuario',
    lastName: 'Prueba',
  };

  beforeEach(() => {
    authProvider = {
      register: vi.fn().mockResolvedValue(undefined),
    };

    useCase = new RegisterUseCase(authProvider);
  });

  it('should register a user with valid data', async () => {
    await useCase.execute(validInput);

    expect(authProvider.register).toHaveBeenCalledExactlyOnceWith({
      email: validInput.email,
      password: validInput.password,
      firstName: validInput.firstName,
      lastName: validInput.lastName,
    });
  });

  it('should accept a password with exactly 8 characters', async () => {
    const password = 'Abcde123';

    await useCase.execute({
      ...validInput,
      password,
      confirmPassword: password,
    });

    expect(authProvider.register).toHaveBeenCalledExactlyOnceWith({
      email: validInput.email,
      password,
      firstName: validInput.firstName,
      lastName: validInput.lastName,
    });
  });

  it('should normalize the email', async () => {
    await useCase.execute({
      ...validInput,
      email: '  USER@EXAMPLE.COM  ',
    });

    expect(authProvider.register).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'user@example.com',
      }),
    );
  });

  it('should trim first name and last name', async () => {
    await useCase.execute({
      ...validInput,
      firstName: '  Usuario  ',
      lastName: '  Prueba  ',
    });

    expect(authProvider.register).toHaveBeenCalledWith(
      expect.objectContaining({
        firstName: 'Usuario',
        lastName: 'Prueba',
      }),
    );
  });

  it.each([
    ['', 'FIRST_NAME_REQUIRED'],
    ['   ', 'FIRST_NAME_REQUIRED'],
  ])('should reject an empty first name', async (value, code) => {
    await expect(
      useCase.execute({ ...validInput, firstName: value }),
    ).rejects.toMatchObject({ code });

    expect(authProvider.register).not.toHaveBeenCalled();
  });

  it.each([
    ['', 'LAST_NAME_REQUIRED'],
    ['   ', 'LAST_NAME_REQUIRED'],
  ])('should reject an empty last name', async (value, code) => {
    await expect(
      useCase.execute({ ...validInput, lastName: value }),
    ).rejects.toMatchObject({ code });

    expect(authProvider.register).not.toHaveBeenCalled();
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

    expect(authProvider.register).not.toHaveBeenCalled();
  });

  it.each([
    ['Abcd123', 'PASSWORD_TOO_SHORT'],
    ['printinpassword2026', 'PASSWORD_UPPERCASE_REQUIRED'],
    ['PRINTINPASSWORD2026', 'PASSWORD_LOWERCASE_REQUIRED'],
    ['PrintinPasswordSecure', 'PASSWORD_NUMBER_REQUIRED'],
  ])('should reject an invalid password', async (password, code) => {
    await expect(
      useCase.execute({
        ...validInput,
        password,
        confirmPassword: password,
      }),
    ).rejects.toMatchObject({ code });

    expect(authProvider.register).not.toHaveBeenCalled();
  });

  it('should reject passwords that do not match', async () => {
    await expect(
      useCase.execute({
        ...validInput,
        confirmPassword: 'DifferentPassword2026',
      }),
    ).rejects.toMatchObject({
      code: 'PASSWORDS_DO_NOT_MATCH',
    });

    expect(authProvider.register).not.toHaveBeenCalled();
  });

  it('should throw an AuthDomainError for invalid data', async () => {
    await expect(
      useCase.execute({
        ...validInput,
        email: 'invalid',
      }),
    ).rejects.toBeInstanceOf(AuthDomainError);
  });

  it('should propagate authentication provider errors', async () => {
    const error = new Error('Provider unavailable');

    vi.mocked(authProvider.register).mockRejectedValueOnce(error);

    await expect(useCase.execute(validInput)).rejects.toBe(error);
  });
});