import type { AuthResponse, LoginRequest, SignupRequest, User } from '@snapprint/shared';
import { create } from 'zustand';
import api, { SessionExpiredError, setSessionExpiredHandler } from '../services/api';
import { clearTokens, getAccessToken, setTokens } from '../services/tokens';
import { useAddressesStore } from './addresses';
import { useCalendarStore } from './calendar';
import { useEditorStore } from './editor';

interface AuthState {
  user: User | null;
  /** True until the stored session has been checked at start-up. */
  isLoading: boolean;
  isAuthenticated: boolean;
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

export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  isLoading: true,
  isAuthenticated: false,

  login: async (data) => {
    const response = await api.post<AuthResponse>('/auth/login', data);
    await setTokens(response.data.tokens.accessToken, response.data.tokens.refreshToken);
    resetUserData();
    set({ user: response.data.user, isAuthenticated: true });
  },

  signup: async (data) => {
    const response = await api.post<AuthResponse>('/auth/signup', data);
    await setTokens(response.data.tokens.accessToken, response.data.tokens.refreshToken);
    resetUserData();
    set({ user: response.data.user, isAuthenticated: true });
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // The local session is cleared even if the server cannot be reached.
    }
    await clearTokens();
    resetUserData();
    set({ user: null, isAuthenticated: false });
  },

  loadUser: async () => {
    try {
      if (!(await getAccessToken())) {
        set({ user: null, isAuthenticated: false });
        return;
      }
      const response = await api.get<User>('/users/me');
      set({ user: response.data, isAuthenticated: true });
    } catch (error) {
      if (!(error instanceof SessionExpiredError)) {
        // Server unreachable or failing: ask the user to sign in again rather than show stale data.
        set({ user: null, isAuthenticated: false });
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
    set({ user: null, isAuthenticated: false });
  },
}));

setSessionExpiredHandler(() => useAuthStore.getState().expireSession());
