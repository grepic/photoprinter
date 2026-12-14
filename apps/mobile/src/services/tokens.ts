import * as SecureStore from 'expo-secure-store';

const ACCESS_TOKEN_KEY = 'access_token';
const REFRESH_TOKEN_KEY = 'refresh_token';

// In-memory cache so every request does not hit the keychain.
let accessTokenCache: string | null | undefined;
let refreshTokenCache: string | null | undefined;

export async function getAccessToken(): Promise<string | null> {
  if (accessTokenCache === undefined) {
    accessTokenCache = await SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
  }
  return accessTokenCache;
}

export async function getRefreshToken(): Promise<string | null> {
  if (refreshTokenCache === undefined) {
    refreshTokenCache = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  }
  return refreshTokenCache;
}

export async function setTokens(accessToken: string, refreshToken: string): Promise<void> {
  accessTokenCache = accessToken;
  refreshTokenCache = refreshToken;
  await Promise.all([
    SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken),
    SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken),
  ]);
}

export async function clearTokens(): Promise<void> {
  accessTokenCache = null;
  refreshTokenCache = null;
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
  ]);
}
