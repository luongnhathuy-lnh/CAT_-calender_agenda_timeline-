import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationService } from '@/services/notificationService';
import { NotificationSettings } from '@/types';

export const SETTINGS_QUERY_KEY = ['notification-settings'];
export const DEVICES_QUERY_KEY = ['registered-devices'];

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
