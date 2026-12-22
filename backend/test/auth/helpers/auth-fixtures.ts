export const frontendOrigin = 'http://localhost:3000';
export const cookieSecret = 'a1'.repeat(32);
export const cookieName = 'printin_refresh';

export const csrfHeaders = {
  Origin: frontendOrigin,
  'X-CSRF-Protection': '1',
};

export const email = 'user@example.com';
export const password = 'SecurePassword2026';
export const refreshToken = 'test-refresh-token';

export const userId = '550e8400-e29b-41d4-a716-446655440000';
export const factorId = '550e8400-e29b-41d4-a716-446655440001';
export const challengeId = '550e8400-e29b-41d4-a716-446655440002';
export const sessionId = '550e8400-e29b-41d4-a716-446655440003';
export const anotherSessionId =
  '550e8400-e29b-41d4-a716-446655440004';

export function createAccessToken(
  id: string,
  aal = 'aal1',
): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      session_id: id,
      aal,
    }),
  ).toString('base64url');

  return `header.${payload}.signature`;
}

export const accessToken = createAccessToken(sessionId);
export const authorization = `Bearer ${accessToken}`;

export const registrationData = {
  email,
  password,
  confirmPassword: password,
  firstName: 'John',
  lastName: 'Doe',
};

export const profile = {
  id: userId,
  firstName: 'John',
  lastName: 'Doe',
  role: 'user',
};

export const session = {
  accessToken,
  refreshToken,
  expiresAt: 1800000000,
};

export const sessionResponse = {
  accessToken,
  expiresAt: session.expiresAt,
};

export const loginResult = {
  user: {
    ...profile,
    email,
    emailVerified: true,
  },
  session,
  mfaRequirement: 'none',
};

export const loginResponse = {
  user: loginResult.user,
  session: sessionResponse,
  mfaRequirement: 'none',
};
