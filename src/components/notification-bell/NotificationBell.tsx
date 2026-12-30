import { useState, useRef, useEffect } from 'react';
import { Bell, Sun, Clock, CheckCheck } from 'lucide-react';
import { useNotificationStore } from '@/store/notificationStore';
import { useTranslation } from '@/hooks/useTranslation';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '@/hooks/useNotificationSettings';
import { IS_LIVE_API } from '@/services/apiClient';
import { formatTime } from '@/utils/dateUtils';
import { useNavigate } from 'react-router-dom';

interface NormalizedNotificationItem {
  id: string;
  type: 'morning_digest' | 'reminder' | 'system';
  title: string;
  body: string;
  created_at: string;
  read: boolean;
  appointment_id?: string | null;
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { t, language } = useTranslation();

  // Demo mode local store
  const localItems = useNotificationStore((s) => s.items);
  const localMarkAllRead = useNotificationStore((s) => s.markAllRead);
  const localMarkRead = useNotificationStore((s) => s.markRead);

  // Live API inbox
  const { data: liveInbox } = useNotifications(20);
  const markReadMutation = useMarkNotificationRead();
  const markAllReadMutation = useMarkAllNotificationsRead();

  const items: NormalizedNotificationItem[] = IS_LIVE_API
    ? (liveInbox?.items ?? []).map((item) => ({
        id: item.id,
        type: item.type,
        title: item.title,
        body: item.body,
        created_at: item.created_at,
        read: item.read,
        appointment_id: item.appointment_id,
      }))
    : localItems.map((item) => ({
        id: item.id,
        type: item.type,
        title: language === 'vi' ? item.title_vi : item.title_en,
        body: language === 'vi' ? item.body_vi : item.body_en,
        created_at: item.created_at,
        read: item.read,
        appointment_id: item.appointment_id,
      }));

  const unreadCount = IS_LIVE_API
    ? (liveInbox?.unread_count ?? 0)
    : localItems.filter((i) => !i.read).length;

  const handleMarkRead = (id: string) => {
    if (IS_LIVE_API) {
      markReadMutation.mutate(id);
    } else {
      localMarkRead(id);
    }
  };

  const handleMarkAllRead = () => {
    if (IS_LIVE_API) {
      markAllReadMutation.mutate();
    } else {
      localMarkAllRead();
    }
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
        aria-label={t.notifications.title}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 origin-top-right rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10 z-50 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-900">
                {t.notifications.title}
              </span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                  {unreadCount} {t.notifications.unreadBadge}
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                {t.notifications.markAllRead}
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {items.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-slate-500">
                {t.notifications.empty}
              </div>
            ) : (
              items.map((item) => {
                const isDigest = item.type === 'morning_digest';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (!item.read) handleMarkRead(item.id);
                      setOpen(false);
                      if (item.appointment_id) {
                        navigate(`/appointments/${item.appointment_id}`);
                      }
                    }}
                    className={`w-full text-left px-4 py-3 transition hover:bg-slate-50 flex gap-3 ${
                      !item.read ? 'bg-indigo-50/40' : ''
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        isDigest
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-indigo-100 text-indigo-700'
                      }`}
                    >
                      {isDigest ? <Sun className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {item.title}
                        </p>
                        <span className="font-mono-time text-[11px] text-slate-400 shrink-0">
                          {formatTime(item.created_at, language)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">
                        {item.body}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
