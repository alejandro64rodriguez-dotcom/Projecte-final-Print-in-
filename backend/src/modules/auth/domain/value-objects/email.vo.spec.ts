import { describe, expect, it } from 'vitest';
import { Email } from './email.vo.js';
import { AuthDomainError } from '../errors/auth-domain.error.js';

describe('Email', () => {
  it('should create a valid email', () => {
    const email = Email.create('user@example.com');

    expect(email).toBeInstanceOf(Email);
    expect(email.getValue()).toBe('user@example.com');
  });

  it('should normalize uppercase characters', () => {
    const email = Email.create('USER@EXAMPLE.COM');

    expect(email.getValue()).toBe('user@example.com');
  });

  it('should remove leading and trailing spaces', () => {
    const email = Email.create('  user@example.com  ');

    expect(email.getValue()).toBe('user@example.com');
  });

  it.each([
    'user+test@example.com',
    'user.name@example.com',
    'user@mail.example.com',
  ])('should accept valid email %s', (value) => {
    expect(Email.create(value).getValue()).toBe(value);
  });

  it.each([
    '',
    '   ',
    'invalid-email',
    'user@',
    '@example.com',
    'user@example',
    'user@@example.com',
    'user name@example.com',
    'user@exam ple.com',
  ])('should reject invalid email %s', (value) => {
    expect(() => Email.create(value)).toThrow(AuthDomainError);
    expect(() => Email.create(value)).toThrow('INVALID_EMAIL');
  });

  it('should expose the correct domain error code', () => {
    expect(() => Email.create('invalid')).toThrow(
      expect.objectContaining({
        code: 'INVALID_EMAIL',
      }),
    );
  });
});