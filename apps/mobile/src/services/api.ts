import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import type { AuthTokens } from '@snapprint/shared';
import { API_URL } from '../config/env';
import { demoAdapter } from 'snapprint-demo';
import { clearTokens, getAccessToken, getRefreshToken, setTokens } from './tokens';

/** Error with an HTTP status, thrown by calls that do not go through axios (uploads). */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Thrown when the refresh token is missing or rejected: the user must sign in again. */
export class SessionExpiredError extends Error {
  constructor() {
    super('Your session has expired. Please sign in again.');
    this.name = 'SessionExpiredError';
  }
}

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

let sessionExpiredHandler: (() => void) | null = null;

/** Registers what happens when the session cannot be refreshed (the auth store logs out). */
export function setSessionExpiredHandler(handler: () => void): void {
  sessionExpiredHandler = handler;
}

const api = axios.create({
  baseURL: API_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  // Offline demo build only (EXPO_PUBLIC_DEMO=1): answers come from demo/fixtures.json.
  ...(demoAdapter ? { adapter: demoAdapter } : {}),
});

api.interceptors.request.use(async (config) => {
  const token = await getAccessToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function isAuthRejection(error: unknown): boolean {
  return (
    axios.isAxiosError(error) &&
    (error.response?.status === 401 || error.response?.status === 403)
  );
}

let refreshInFlight: Promise<string> | null = null;

/**
 * Exchanges the refresh token for a new token pair. Concurrent callers share one request.
 * If the server rejects the refresh token, the tokens are cleared, the session-expired
 * handler runs and a SessionExpiredError is thrown.
 */
export function refreshAccessToken(): Promise<string> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const refreshToken = await getRefreshToken();
      if (!refreshToken) {
        throw new SessionExpiredError();
      }
      const response = await axios.post<AuthTokens>(`${API_URL}/auth/refresh`, undefined, {
        headers: { Authorization: `Bearer ${refreshToken}`, Accept: 'application/json' },
        timeout: 30000,
      });
      await setTokens(response.data.accessToken, response.data.refreshToken);
      return response.data.accessToken;
    })()
      .catch(async (error: unknown) => {
        if (error instanceof SessionExpiredError || isAuthRejection(error)) {
          await clearTokens();
          sessionExpiredHandler?.();
          throw new SessionExpiredError();
        }
        throw error;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error) || !error.config) {
      throw error;
    }
    const config = error.config as RetriableConfig;
    const url = config.url ?? '';
    if (error.response?.status !== 401 || config._retried || url.startsWith('/auth/')) {
      throw error;
    }
    config._retried = true;
    const token = await refreshAccessToken();
    config.headers.Authorization = `Bearer ${token}`;
    return api(config);
  }
);

/** Turns the `message` of an API error body (string or string[]) into one string. */
export function messageFromBody(body: unknown): string | null {
  if (!body || typeof body !== 'object' || !('message' in body)) {
    return null;
  }
  const message = (body as { message?: unknown }).message;
  if (typeof message === 'string' && message.trim()) {
    return message;
  }
  if (Array.isArray(message)) {
    const parts = message.filter((m): m is string => typeof m === 'string' && m.trim() !== '');
    return parts.length > 0 ? parts.join('\n') : null;
  }
  return null;
}

function statusMessage(status: number): string {
  if (status === 401) return 'Please sign in again.';
  if (status === 403) return 'You are not allowed to do that.';
  if (status === 404) return 'Not found.';
  if (status === 413) return 'The file is too large.';
  if (status === 429) return 'Too many requests. Please wait a moment and try again.';
  if (status >= 500) return 'The server had a problem. Please try again later.';
  return `Request failed (${status}).`;
}

const OFFLINE_MESSAGE = 'Cannot reach the server. Check your connection and try again.';

/** Readable message for any error thrown by the API layer. */
export function errorMessage(error: unknown): string {
  if (error instanceof SessionExpiredError) {
    return error.message;
  }
  if (error instanceof ApiError) {
    return error.message || statusMessage(error.status);
  }
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError;
    if (axiosError.response) {
      return messageFromBody(axiosError.response.data) ?? statusMessage(axiosError.response.status);
    }
    if (axiosError.code === 'ECONNABORTED') {
      return 'The request timed out. Please try again.';
    }
    return OFFLINE_MESSAGE;
  }
  if (error instanceof TypeError && /network/i.test(error.message)) {
    return OFFLINE_MESSAGE;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'Something went wrong. Please try again.';
}

export default api;
