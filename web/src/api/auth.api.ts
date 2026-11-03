import { httpClient } from './http-client';
import type { AuthResponse, User } from './types';

export interface RegisterPayload {
  email: string;
  password: string;
  fullName: string;
  role: 'CUSTOMER' | 'SELLER';
  storeName?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

/**
 * Creates an account. The API does not log the user in, so the caller logs in right after.
 */
export async function registerRequest(payload: RegisterPayload): Promise<User> {
  const response = await httpClient.post<User>('/auth/register', payload);
  return response.data;
}

/**
 * Logs in. The API sets the refresh token cookie and returns the access token.
 */
export async function loginRequest(payload: LoginPayload): Promise<AuthResponse> {
  const response = await httpClient.post<AuthResponse>('/auth/login', payload);
  return response.data;
}

/**
 * Revokes the refresh token and clears its cookie.
 */
export async function logoutRequest(): Promise<void> {
  await httpClient.post('/auth/logout');
}
