let accessToken: string | null = null;

/**
 * Returns the current access token, kept only in memory.
 * It is never written to localStorage, so an XSS script cannot read it from storage,
 * and it disappears when the tab is closed (the httpOnly refresh cookie restores the session).
 */
export function getAccessToken(): string | null {
  return accessToken;
}

/**
 * Stores (or clears with `null`) the access token in memory.
 */
export function setAccessToken(token: string | null): void {
  accessToken = token;
}
