import { useEffect, useState } from 'react';
import { Sun, Bell, Mail, Smartphone, Check, Moon, Monitor } from 'lucide-react';
import {
  useNotificationSettings,
  useRegisterWebPush,
  useUpdateNotificationSettings,
} from '@/hooks/useNotificationSettings';
import { useAppointments } from '@/hooks/useAppointments';
import { useTranslation } from '@/hooks/useTranslation';
import { useAuthStore } from '@/store/authStore';
import { useUiStore, Theme } from '@/store/uiStore';
import { buildMorningDigest } from '@/utils/digestFormatter';

export function Settings() {
  const { t, language } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const addToast = useUiStore((s) => s.addToast);
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  const { data: settings } = useNotificationSettings();
  const { data: appointments = [] } = useAppointments();
  const updateSettings = useUpdateNotificationSettings();
  const registerPush = useRegisterWebPush();

  const [morningEnabled, setMorningEnabled] = useState(true);
  const [morningTime, setMorningTime] = useState('07:00');
  const [pushEnabled, setPushEnabled] = useState(true);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [previewTab, setPreviewTab] = useState<'push' | 'email'>('push');
  const [browserPerm, setBrowserPerm] = useState<NotificationPermission>(
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'default'
  );

  useEffect(() => {
    if (settings) {
      setMorningEnabled(settings.morning_summary_enabled);
      setMorningTime(settings.morning_summary_time);
      setPushEnabled(settings.push_enabled);
      setEmailEnabled(settings.email_enabled);
    }
  }, [settings]);

  const handleSave = async () => {
    await updateSettings.mutateAsync({
      morning_summary_enabled: morningEnabled,
      morning_summary_time: morningTime,
      push_enabled: pushEnabled,
      email_enabled: emailEnabled,
    });
    addToast(t.settings.savedToast);
  };

  const handleRegisterPush = async () => {
    const res = await registerPush.mutateAsync();
    setBrowserPerm(res.permission);
    if (res.permission === 'granted') {
      addToast(
        language === 'vi'
          ? 'Đã cấp quyền Web Push và đăng ký thiết bị!'
          : 'Web Push enabled & device registered!'
      );
    } else {
      addToast(
        language === 'vi'
          ? 'Trình duyệt chưa cấp quyền thông báo.'
          : 'Browser notification permission not granted.',
        'error'
      );
    }
  };

  const digest = buildMorningDigest(appointments, language, user?.full_name);

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
          {t.settings.title}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{t.settings.subtitle}</p>
      </div>

      {/* Theme Selector Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-slate-100 p-2.5 text-slate-600">
            <Monitor className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {language === 'vi' ? 'Giao diện' : 'Appearance'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {language === 'vi'
                ? 'Chọn chế độ sáng, tối hoặc theo thiết bị'
                : 'Choose light, dark or follow your device setting'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 pt-1">
          {(
            [
              {
                id: 'light' as Theme,
                icon: Sun,
                label: language === 'vi' ? 'Sáng' : 'Light',
                sub: language === 'vi' ? 'Nền trắng' : 'White background',
                iconColor: 'text-amber-500',
                bg: 'bg-amber-50',
              },
              {
                id: 'dark' as Theme,
                icon: Moon,
                label: language === 'vi' ? 'Tối' : 'Dark',
                sub: language === 'vi' ? 'Nền tối' : 'Dark background',
                iconColor: 'text-indigo-500',
                bg: 'bg-indigo-50',
              },
              {
                id: 'system' as Theme,
                icon: Monitor,
                label: language === 'vi' ? 'Thiết bị' : 'System',
                sub: language === 'vi' ? 'Theo hệ điều hành' : 'Follow OS',
                iconColor: 'text-slate-500',
                bg: 'bg-slate-100',
              },
            ]
          ).map((opt) => {
            const Icon = opt.icon;
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setTheme(opt.id);
                  addToast(
                    language === 'vi'
                      ? `Đã chuyển giao diện: ${opt.label}`
                      : `Theme changed to ${opt.label}`,
                    'info'
                  );
                }}
                className={`flex flex-col items-center gap-2 rounded-xl border p-4 text-center transition ${
                  active
                    ? 'border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-600/15'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className={`rounded-xl p-2.5 ${opt.bg}`}>
                  <Icon className={`h-5 w-5 ${opt.iconColor}`} />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">{opt.label}</p>
                  <p className="text-[11px] text-slate-500">{opt.sub}</p>
                </div>
                {active && (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white">
                    <Check className="h-3 w-3" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Morning Summary Digest Settings */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
              <Sun className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {t.settings.morningCardTitle}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">{t.settings.morningCardDesc}</p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={morningEnabled}
            aria-label={language === 'vi' ? 'Bật tóm tắt buổi sáng' : 'Enable morning digest'}
            onClick={() => setMorningEnabled((v) => !v)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
              morningEnabled ? 'bg-indigo-600' : 'bg-slate-200'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition ${
                morningEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t.settings.summaryTime}
            </label>
            <input
              type="time"
              value={morningTime}
              disabled={!morningEnabled}
              onChange={(e) => setMorningTime(e.target.value)}
              className="font-mono-time w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-400 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t.profile.timezoneTitle}
            </label>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-700">
              {user?.timezone}
            </div>
          </div>
        </div>

        {/* Channels */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <h3 className="text-sm font-semibold text-slate-600">
            {t.settings.channelsTitle}
          </h3>

          <label className="flex items-center justify-between rounded-xl border border-slate-200 p-4 cursor-pointer hover:bg-slate-50/70">
            <div className="flex items-start gap-3">
              <Bell className="h-4 w-4 text-indigo-600 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {t.settings.webPushLabel}
                </p>
                <p className="text-xs text-slate-500">{t.settings.webPushDesc}</p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={pushEnabled}
              onChange={(e) => setPushEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl border border-slate-200 p-4 cursor-pointer hover:bg-slate-50/70">
            <div className="flex items-start gap-3">
              <Mail className="h-4 w-4 text-indigo-600 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {t.settings.emailLabel}
                </p>
                <p className="text-xs text-slate-500">{t.settings.emailDesc}</p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={emailEnabled}
              onChange={(e) => setEmailEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
          </label>
        </div>

        {/* Web Push Device Registration */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-slate-50 p-4">
          <div className="flex items-center gap-2.5 text-xs">
            <Smartphone className="h-4 w-4 text-slate-500" />
            <span className="font-semibold text-slate-700">
              {t.settings.browserPermission}:
            </span>
            <span
              className={`rounded-full px-2 py-0.5 font-semibold ${
                browserPerm === 'granted'
                  ? 'bg-emerald-100 text-emerald-700'
                  : browserPerm === 'denied'
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-amber-100 text-amber-700'
              }`}
            >
              {browserPerm === 'granted'
                ? t.settings.permissionGranted
                : browserPerm === 'denied'
                  ? t.settings.permissionDenied
                  : t.settings.permissionDefault}
            </span>
          </div>

          <button
            type="button"
            onClick={handleRegisterPush}
            disabled={registerPush.isPending}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100"
          >
            {t.settings.enableBrowserPush}
          </button>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            disabled={updateSettings.isPending}
            className="sakuga-press rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
          >
            {updateSettings.isPending ? t.common.saving : t.common.save}
          </button>
        </div>
      </section>

      {/* Passive Morning Digest Format Preview */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{t.settings.previewTitle}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{t.settings.previewDesc}</p>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              aria-pressed={previewTab === 'push'}
              onClick={() => setPreviewTab('push')}
              className={`rounded-md px-3 py-1 text-xs font-semibold ${
                previewTab === 'push' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              {t.settings.previewPushTab}
            </button>
            <button
              type="button"
              aria-pressed={previewTab === 'email'}
              onClick={() => setPreviewTab('email')}
              className={`rounded-md px-3 py-1 text-xs font-semibold ${
                previewTab === 'email' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              {t.settings.previewEmailTab}
            </button>
          </div>
        </div>

        {previewTab === 'push' ? (
          <div className="max-w-md rounded-2xl border border-slate-200 bg-slate-900 p-4 text-white shadow-lg">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-400">
                <Sun className="h-3.5 w-3.5" />
                {t.brand} • Web Push
              </span>
              <span className="font-mono-time">{morningTime}</span>
            </div>
            <p className="mt-2 text-sm font-bold">{digest.title}</p>
            <p className="mt-1 text-xs text-slate-300 leading-relaxed">{digest.summaryLine}</p>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-3">
            <div className="border-b border-slate-200 pb-3 text-xs text-slate-500 space-y-1">
              <p>
                <strong className="text-slate-700">To:</strong> {user?.email}
              </p>
              <p>
                <strong className="text-slate-700">Subject:</strong> [{t.brand}] {digest.title}
              </p>
            </div>
            <p className="text-sm font-medium text-slate-800">{digest.summaryLine}</p>
            {digest.items.length > 0 && (
              <ul className="space-y-1.5 pt-1">
                {digest.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-xs border border-slate-200"
                  >
                    <span className="font-mono-time font-bold text-indigo-600">
                      {item.time}
                    </span>
                    <span className="font-semibold text-slate-800">{item.title}</span>
                    {item.location && (
                      <span className="text-slate-400 ml-auto">{item.location}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
