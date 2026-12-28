import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { InAppNotification } from '@/types';

interface NotificationState {
  items: InAppNotification[];
  addNotification: (item: Omit<InAppNotification, 'id' | 'created_at' | 'read'>) => void;
  markAllRead: () => void;
  markRead: (id: string) => void;
  seedInitial: () => void;
}

const initialSeed: InAppNotification[] = [
  {
    id: 'notif-seed-1',
    title_en: 'Morning Digest Ready (07:00)',
    title_vi: 'Tổng hợp buổi sáng (07:00)',
    body_en: 'Today you have 3 appointments: 09:00 Client Roadmap Sync, 14:00 Architecture Review, 17:30 Dental Checkup.',
    body_vi: 'Hôm nay bạn có 3 cuộc hẹn: 09:00 Họp lộ trình khách hàng, 14:00 Review kiến trúc, 17:30 Khám nha khoa.',
    type: 'morning_digest',
    created_at: new Date().toISOString(),
    read: false,
  },
  {
    id: 'notif-seed-2',
    title_en: 'Reminder: 1 hour before',
    title_vi: 'Nhắc nhở: Trước 1 giờ',
    body_en: 'Client Roadmap Sync starts at 09:00 in Room 4B / Google Meet.',
    body_vi: 'Họp lộ trình khách hàng bắt đầu lúc 09:00 tại Phòng 4B / Google Meet.',
    type: 'reminder',
    created_at: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
    read: false,
  },
];

export const useNotificationStore = create<NotificationState>()(
  persist(
    (set, get) => ({
      items: initialSeed,
      addNotification: (item) =>
        set((state) => ({
          items: [
            {
              ...item,
              id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              created_at: new Date().toISOString(),
              read: false,
            },
            ...state.items,
          ].slice(0, 25),
        })),
      markAllRead: () =>
        set((state) => ({
          items: state.items.map((n) => ({ ...n, read: true })),
        })),
      markRead: (id) =>
        set((state) => ({
          items: state.items.map((n) => (n.id === id ? { ...n, read: true } : n)),
        })),
      seedInitial: () => {
        if (get().items.length === 0) {
          set({ items: initialSeed });
        }
      },
    }),
    {
      name: 'cat-notifications',
    }
  )
);
