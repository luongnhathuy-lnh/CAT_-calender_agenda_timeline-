import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationService } from '@/services/notificationService';
import { IS_LIVE_API } from '@/services/apiClient';
import { NotificationSettings } from '@/types';

export const SETTINGS_QUERY_KEY = ['notification-settings'];
export const DEVICES_QUERY_KEY = ['registered-devices'];
export const NOTIFICATIONS_QUERY_KEY = ['in-app-notifications'];

export function useNotifications(limit = 20) {
  return useQuery({
    queryKey: [...NOTIFICATIONS_QUERY_KEY, limit],
    queryFn: () => notificationService.listNotifications(limit),
    enabled: IS_LIVE_API,
    refetchInterval: 30_000,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => notificationService.markNotificationRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => notificationService.markAllNotificationsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
    },
  });
}

export function useNotificationSettings() {
  return useQuery({
    queryKey: SETTINGS_QUERY_KEY,
    queryFn: () => notificationService.getSettings(),
  });
}

export function useUpdateNotificationSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (partial: Partial<NotificationSettings>) =>
      notificationService.updateSettings(partial),
    onSuccess: (updated) => {
      queryClient.setQueryData(SETTINGS_QUERY_KEY, updated);
    },
  });
}

export function useRegisteredDevices() {
  return useQuery({
    queryKey: DEVICES_QUERY_KEY,
    queryFn: () => notificationService.listDevices(),
  });
}

export function useRegisterWebPush() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => notificationService.registerWebPushDevice(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: DEVICES_QUERY_KEY });
    },
  });
}
