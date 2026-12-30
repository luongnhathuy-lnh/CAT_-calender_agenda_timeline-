import { NotificationSettings, RegisteredDevice } from '@/types';
import { apiClient, IS_LIVE_API } from './apiClient';
import { mockBackend } from './mockBackend';

export interface ServerInAppNotification {
  id: string;
  user_id: string;
  type: 'morning_digest' | 'reminder' | 'system';
  title: string;
  body: string;
  appointment_id?: string | null;
  read: boolean;
  created_at: string;
}

export interface NotificationsInboxResponse {
  items: ServerInAppNotification[];
  unread_count: number;
}

export const notificationService = {
  async listNotifications(limit = 20): Promise<NotificationsInboxResponse> {
    const { data } = await apiClient.get<NotificationsInboxResponse>('/notifications', {
      params: { limit },
    });
    return data;
  },

  async markNotificationRead(id: string): Promise<ServerInAppNotification> {
    const { data } = await apiClient.patch<ServerInAppNotification>(`/notifications/${id}/read`);
    return data;
  },

  async markAllNotificationsRead(): Promise<{ updated_count: number }> {
    const { data } = await apiClient.post<{ updated_count: number }>('/notifications/read-all');
    return data;
  },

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
