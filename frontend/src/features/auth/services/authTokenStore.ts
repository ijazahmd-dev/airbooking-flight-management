/**
 * In-memory storage for the short-lived JWT access token.
 * Refresh tokens remain exclusively in an HttpOnly cookie managed by the backend.
 */
let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function clearAccessToken(): void {
  accessToken = null;
}

