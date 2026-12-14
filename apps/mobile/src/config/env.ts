import Constants from 'expo-constants';

function readApiUrl(): string {
  const extra: unknown = Constants.expoConfig?.extra;
  if (extra && typeof extra === 'object' && 'apiUrl' in extra) {
    const value = (extra as { apiUrl?: unknown }).apiUrl;
    if (typeof value === 'string' && value.length > 0) {
      return value.replace(/\/+$/, '');
    }
  }
  return 'http://localhost:3000/api';
}

/** Base URL of the REST API, ends with /api. */
export const API_URL = readApiUrl();

/** URL scheme from app.json, used for Stripe redirects. */
export const APP_SCHEME = 'snapprint';

export const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';
