import type { AuthResponse, LoginRequest, SignupRequest, User } from '@snapprint/shared';
import { create } from 'zustand';
import api, { SessionExpiredError, setSessionExpiredHandler } from '../services/api';
import { clearTokens, getAccessToken, getRefreshToken, setTokens } from '../services/tokens';
import { useAddressesStore } from './addresses';
import { useCalendarStore } from './calendar';
import { useEditorStore } from './editor';

interface AuthState {
  user: User | null;
  /** True until the stored session has been checked (or a guest session started) at start-up. */
  isLoading: boolean;
  /** True with any session, a guest's included. */
  isAuthenticated: boolean;
  /** True while the person has no account yet: they can take and edit photos, not order. */
  isGuest: boolean;
  /** Set when no session could be started (server unreachable). */
  startError: string | null;
  login: (data: LoginRequest) => Promise<void>;
  signup: (data: SignupRequest) => Promise<void>;
  logout: () => Promise<void>;
  loadUser: () => Promise<void>;
  updateName: (name: string) => Promise<void>;
  /** Local sign-out after the session could not be refreshed. */
  expireSession: () => void;
}

function resetUserData(): void {
  useEditorStore.getState().clear();
  useCalendarStore.getState().clear();
  useAddressesStore.setState({ addresses: [], loaded: false, error: null, pickedAddressId: null });
}

function sessionState(user: User) {
  return { user, isAuthenticated: true, isGuest: !!user.isGuest, startError: null };
}

/** A fresh session without an account, so the camera and editor work right away. */
async function startGuest(): Promise<User> {
  const response = await api.post<AuthResponse>('/auth/guest');
  await setTokens(response.data.tokens.accessToken, response.data.tokens.refreshToken);
  return response.data.user;
}

export const useAuthStore = create<AuthState>()((set, get) => {
  /** Signs in or up; what the guest made on this device carries over to the account. */
  const enter = async (path: '/auth/login' | '/auth/signup', data: LoginRequest | SignupRequest) => {
    const wasGuest = get().isGuest;
    const guestRefreshToken = wasGuest ? (await getRefreshToken()) ?? undefined : undefined;
    const response = await api.post<AuthResponse>(path, { ...data, guestRefreshToken });
    await setTokens(response.data.tokens.accessToken, response.data.tokens.refreshToken);
    // Keep the photo being edited and the calendar in progress: they now belong to the account.
    if (!wasGuest) resetUserData();
    useAddressesStore.setState({ addresses: [], loaded: false, error: null, pickedAddressId: null });
    set(sessionState(response.data.user));
  };

  const restartAsGuest = async () => {
    try {
      set(sessionState(await startGuest()));
    } catch (error) {
      set({ user: null, isAuthenticated: false, isGuest: false, startError: (error as Error).message || 'Could not connect' });
    }
  };

  return {
    user: null,
    isLoading: true,
    isAuthenticated: false,
    isGuest: false,
    startError: null,

    login: (data) => enter('/auth/login', data),
    signup: (data) => enter('/auth/signup', data),

    logout: async () => {
      try {
        await api.post('/auth/logout');
      } catch {
        // The local session is cleared even if the server cannot be reached.
      }
      await clearTokens();
      resetUserData();
      await restartAsGuest();
    },

    loadUser: async () => {
      set({ isLoading: true, startError: null });
      try {
        if (!(await getAccessToken())) {
          await restartAsGuest();
          return;
        }
        const response = await api.get<User>('/users/me');
        set(sessionState(response.data));
      } catch (error) {
        if (!(error instanceof SessionExpiredError)) {
          set({ user: null, isAuthenticated: false, isGuest: false, startError: (error as Error).message || 'Could not connect' });
        }
      } finally {
        set({ isLoading: false });
      }
    },

    updateName: async (name) => {
      const response = await api.patch<User>('/users/me', { name: name.trim() });
      set({ user: response.data });
    },

    expireSession: () => {
      resetUserData();
      set({ user: null, isAuthenticated: false, isGuest: false });
      void clearTokens().then(restartAsGuest);
    },
  };
});

setSessionExpiredHandler(() => useAuthStore.getState().expireSession());
