import { NotificationSettings, RegisteredDevice } from '@/types';
import { apiClient, IS_LIVE_API } from './apiClient';
import { mockBackend } from './mockBackend';

export const notificationService = {
  async getSettings(): Promise<NotificationSettings> {
    if (!IS_LIVE_API) {
      return mockBackend.getNotificationSettings();
    }
    const { data } = await apiClient.get<NotificationSettings>('/notifications/settings');
    return data;
  },

  async updateSettings(
    partial: Partial<NotificationSettings>
  ): Promise<NotificationSettings> {
    if (!IS_LIVE_API) {
      return mockBackend.updateNotificationSettings(partial);
    }
    const { data } = await apiClient.put<NotificationSettings>(
      '/notifications/settings',
      partial
    );
    return data;
  },

  async listDevices(): Promise<RegisteredDevice[]> {
    if (!IS_LIVE_API) {
      return mockBackend.listDevices();
    }
    const { data } = await apiClient.get<RegisteredDevice[]>('/devices');
    return data;
  },

  async registerWebPushDevice(): Promise<{
    permission: NotificationPermission;
    device?: RegisteredDevice;
  }> {
    if (!('Notification' in window)) {
      return { permission: 'denied' };
    }

    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return { permission };
    }

    let endpointToken = `webpush-${Math.random().toString(36).slice(2, 12)}`;
    if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.register('/sw.js');
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          endpointToken = sub.endpoint.slice(-16);
        }
      } catch {
        // Service worker optional in preview
      }
    }

    const payload = {
      name: `${navigator.platform || 'Web'} Browser`,
      platform: 'web' as const,
      token_preview: `fcm/web:${endpointToken}`,
    };

    if (!IS_LIVE_API) {
      const device = await mockBackend.registerDevice(payload);
      return { permission, device };
    }

    const { data } = await apiClient.post<RegisteredDevice>('/devices/register', payload);
    return { permission, device: data };
  },
};
