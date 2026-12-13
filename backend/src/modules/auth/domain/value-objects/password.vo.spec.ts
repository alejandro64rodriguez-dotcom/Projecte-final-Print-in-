import { describe, expect, it } from 'vitest';
import { Password } from './password.vo.js';
import { AuthDomainError } from '../errors/auth-domain.error.js';

describe('Password', () => {
  it('should create a valid password', () => {
    const value = 'PrintinPassword2026';
    const password = Password.create(value);

    expect(password).toBeInstanceOf(Password);
    expect(password.getValue()).toBe(value);
  });

  it('should accept a password with exactly 15 characters', () => {
    const value = 'Abcdefghijk1234';

    expect(Password.create(value).getValue()).toBe(value);
  });

  it('should accept passwords without special characters', () => {
    const value = 'PrintinPassword2026';

    expect(Password.create(value).getValue()).toBe(value);
  });

  it('should accept passwords with special characters', () => {
    const value = 'PrintinPassword2026!@#';

    expect(Password.create(value).getValue()).toBe(value);
  });

  it.each(['', 'Abc123', 'Abcdefghij1234'])(
    'should reject short passwords',
    (value) => {
      expect(() => Password.create(value)).toThrow(AuthDomainError);
      expect(() => Password.create(value)).toThrow(
        'PASSWORD_TOO_SHORT',
      );
    },
  );

  it('should reject passwords without uppercase letters', () => {
    expect(() => Password.create('printinpassword2026')).toThrow(
      'PASSWORD_UPPERCASE_REQUIRED',
    );
  });

  it('should reject passwords without lowercase letters', () => {
    expect(() => Password.create('PRINTINPASSWORD2026')).toThrow(
      'PASSWORD_LOWERCASE_REQUIRED',
    );
  });

  it('should reject passwords without numbers', () => {
    expect(() => Password.create('PrintinPasswordSecure')).toThrow(
      'PASSWORD_NUMBER_REQUIRED',
    );
  });

  it('should preserve leading and trailing spaces', () => {
    const value = '  PrintinPassword2026  ';

    expect(Password.create(value).getValue()).toBe(value);
  });

  it('should preserve the original letter casing', () => {
    const value = 'PrInTiNPaSsWoRd2026';

    expect(Password.create(value).getValue()).toBe(value);
  });

  it.each([
    ['Abc123', 'PASSWORD_TOO_SHORT'],
    ['printinpassword2026', 'PASSWORD_UPPERCASE_REQUIRED'],
    ['PRINTINPASSWORD2026', 'PASSWORD_LOWERCASE_REQUIRED'],
    ['PrintinPasswordSecure', 'PASSWORD_NUMBER_REQUIRED'],
  ])('should expose the correct domain error code', (value, code) => {
    expect(() => Password.create(value)).toThrow(
      expect.objectContaining({ code }),
    );
  });
});