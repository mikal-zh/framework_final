export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

const ACCESS_TOKEN_KEY = 'accessToken'
const REFRESH_TOKEN_KEY = 'refreshToken'

interface Tokens {
  accessToken: string
  refreshToken: string
}

/** Stores both tokens in localStorage. */
export function saveTokens(tokens: Tokens) {
  localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken)
  localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken)
}

/** Removes both tokens (logout). */
export function clearTokens() {
  localStorage.removeItem(ACCESS_TOKEN_KEY)
  localStorage.removeItem(REFRESH_TOKEN_KEY)
}

/** True if the user has logged in before on this browser. */
export function hasTokens() {
  return localStorage.getItem(REFRESH_TOKEN_KEY) !== null
}

/** Sends one request to the API with the access token, if there is one. */
function send(path: string, options: RequestInit) {
  const headers = new Headers(options.headers)
  const accessToken = localStorage.getItem(ACCESS_TOKEN_KEY)
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }
  if (options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  return fetch(`${API_URL}/api${path}`, { ...options, headers })
}

/** Asks the API for a new pair of tokens. Returns false if the refresh token is no longer valid. */
async function refreshTokens() {
  const response = await fetch(`${API_URL}/api/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: localStorage.getItem(REFRESH_TOKEN_KEY) }),
  })
  if (!response.ok) {
    return false
  }
  saveTokens(await response.json())
  return true
}

/**
 * Calls the API and returns the JSON body.
 * On a 401, it refreshes the tokens once and replays the request; if that fails, it logs out.
 * Any other error is thrown with the message sent by the API.
 */
export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response = await send(path, options)

  if (response.status === 401 && hasTokens()) {
    if (await refreshTokens()) {
      response = await send(path, options)
    } else {
      clearTokens()
      window.location.assign('/login')
    }
  }

  const body = await response.json().catch(() => null)
  if (!response.ok) {
    const message = Array.isArray(body?.message) ? body.message.join(', ') : body?.message
    throw new Error(message ?? 'Something went wrong')
  }
  return body as T
}
