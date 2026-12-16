export function getSetCookie(headers: unknown): string {
  if (
    !Array.isArray(headers) ||
    typeof headers[0] !== 'string'
  ) {
    throw new Error('Expected Set-Cookie header');
  }

  return headers[0];
}

export function getCookiePair(
  setCookie: string,
): string {
  const cookie = setCookie.split(';')[0];

  if (!cookie) {
    throw new Error('Expected cookie value');
  }

  return cookie;
}
