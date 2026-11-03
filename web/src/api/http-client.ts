import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { getAccessToken, setAccessToken } from '../lib/token-store';
import type { AuthResponse } from './types';

const REFRESH_PATH = '/auth/refresh';
const HTTP_UNAUTHORIZED = 401;

export const httpClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
});

let pendingRefresh: Promise<AuthResponse> | null = null;
let onSessionExpired: () => void = () => undefined;

/**
 * Registers the callback run when the session cannot be renewed (the AuthProvider logs the user out).
 */
export function setSessionExpiredHandler(handler: () => void): void {
  onSessionExpired = handler;
}

/**
 * Asks the API for a new access token using the httpOnly refresh cookie.
 *
 * Concurrent callers share the same in-flight promise. This matters because the API rotates
 * the refresh token on each call: two parallel refreshes would present the same token twice,
 * the API would treat the second one as a stolen token and revoke the whole session.
 * React StrictMode (which runs effects twice in development) would trigger exactly that.
 */
export function refreshAccessToken(): Promise<AuthResponse> {
  if (pendingRefresh === null) {
    pendingRefresh = httpClient
      .post<AuthResponse>(REFRESH_PATH)
      .then((response) => {
        setAccessToken(response.data.accessToken);
        return response.data;
      })
      .finally(() => {
        pendingRefresh = null;
      });
  }
  return pendingRefresh;
}

httpClient.interceptors.request.use((config) => {
  const accessToken = getAccessToken();
  if (accessToken !== null) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  hasBeenRetried?: boolean;
}

httpClient.interceptors.response.use(undefined, async (error: AxiosError) => {
  const originalRequest = error.config as RetriableRequestConfig | undefined;
  const shouldTryRefresh =
    error.response?.status === HTTP_UNAUTHORIZED &&
    originalRequest !== undefined &&
    !originalRequest.hasBeenRetried &&
    originalRequest.url !== REFRESH_PATH &&
    getAccessToken() !== null;
  if (!shouldTryRefresh) {
    throw error;
  }
  originalRequest.hasBeenRetried = true;
  try {
    await refreshAccessToken();
  } catch (refreshError) {
    setAccessToken(null);
    onSessionExpired();
    throw refreshError;
  }
  return httpClient(originalRequest);
});
