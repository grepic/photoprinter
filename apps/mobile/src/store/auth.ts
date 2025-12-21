import { create } from 'zustand';
import api from '../services/api';
import { setTokens, clearTokens } from '../services/auth';
import { User, SignupRequest, LoginRequest, AuthResponse } from '@snapprint/shared';

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (data: LoginRequest) => Promise<void>;
  signup: (data: SignupRequest) => Promise<void>;
  logout: () => Promise<void>;
  loadUser: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: false,
  isAuthenticated: false,

  login: async (data) => {
    set({ isLoading: true });
    try {
      const response = await api.post<AuthResponse>('/auth/login', data);
      await setTokens(response.data.tokens.accessToken, response.data.tokens.refreshToken);
      set({ user: response.data.user, isAuthenticated: true, isLoading: false });
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  signup: async (data) => {
    set({ isLoading: true });
    try {
      const response = await api.post<AuthResponse>('/auth/signup', data);
      await setTokens(response.data.tokens.accessToken, response.data.tokens.refreshToken);
      set({ user: response.data.user, isAuthenticated: true, isLoading: false });
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch (error) {
      // Ignore errors
    }
    await clearTokens();
    set({ user: null, isAuthenticated: false });
  },

  loadUser: async () => {
    set({ isLoading: true });
    try {
      const response = await api.get<User>('/users/me');
      set({ user: response.data, isAuthenticated: true, isLoading: false });
    } catch (error) {
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },
}));
