import { AuthResponse, User } from '@/types';
import { apiClient, IS_LIVE_API } from './apiClient';
import { mockBackend } from './mockBackend';

export const authService = {
  async login(email: string, password: string): Promise<AuthResponse> {
    if (!IS_LIVE_API) {
      return mockBackend.login(email);
    }
    const { data } = await apiClient.post<AuthResponse>('/auth/login', { email, password });
    return data;
  },

  async register(payload: {
    email: string;
    password: string;
    full_name: string;
    timezone: string;
  }): Promise<AuthResponse> {
    if (!IS_LIVE_API) {
      return mockBackend.register(payload);
    }
    const { data } = await apiClient.post<AuthResponse>('/auth/register', payload);
    return data;
  },

  async logout(): Promise<void> {
    if (!IS_LIVE_API) return;
    await apiClient.post('/auth/logout');
  },

  async forgotPassword(email: string): Promise<void> {
    if (!IS_LIVE_API) return;
    await apiClient.post('/auth/forgot-password', { email });
  },

  async resetPassword(token: string, new_password: string): Promise<void> {
    if (!IS_LIVE_API) return;
    await apiClient.post('/auth/reset-password', { token, new_password });
  },

  async updateProfile(partial: Partial<User>): Promise<User> {
    if (!IS_LIVE_API) {
      return mockBackend.updateProfile(partial);
    }
    const { data } = await apiClient.put<User>('/users/me', partial);
    return data;
  },
};
