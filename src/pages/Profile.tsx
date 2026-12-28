import { useState } from 'react';
import { User, Globe, ShieldCheck, Smartphone } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useTranslation } from '@/hooks/useTranslation';
import { useUiStore } from '@/store/uiStore';
import { useRegisteredDevices } from '@/hooks/useNotificationSettings';
import { authService } from '@/services/authService';
import { formatDateShort } from '@/utils/dateUtils';

const TIMEZONES = [
  'Asia/Ho_Chi_Minh',
  'Asia/Bangkok',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Los_Angeles',
  'UTC',
];

export function Profile() {
  const { t, language } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const addToast = useUiStore((s) => s.addToast);
  const { data: devices = [] } = useRegisteredDevices();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [timezone, setTimezone] = useState(user?.timezone || 'Asia/Ho_Chi_Minh');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    setSaving(true);
    try {
      const updated = await authService.updateProfile({
        full_name: fullName.trim(),
        timezone,
      });
      updateUser(updated);
      addToast(t.profile.savedToast);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
          {t.profile.title}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{t.profile.subtitle}</p>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-5"
      >
        <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-lg font-bold text-indigo-700">
            {user?.avatar_initials || 'CB'}
          </div>
          <div>
            <p className="text-base font-bold text-slate-900">{user?.full_name}</p>
            <p className="text-sm text-slate-500">{user?.email}</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
              <User className="h-3.5 w-3.5" />
              {t.auth.fullName}
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3.5 py-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
              <Globe className="h-3.5 w-3.5" />
              {t.profile.timezoneTitle}
            </label>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-slate-500">{t.profile.timezoneHelp}</p>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="sakuga-press rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? t.common.saving : t.common.save}
          </button>
        </div>
      </form>

      {/* Registered Push Devices */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-bold text-slate-900">{t.profile.devicesTitle}</h2>
        </div>

        {devices.length === 0 ? (
          <p className="text-sm text-slate-500">{t.profile.noDevices}</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {devices.map((dev) => (
              <div key={dev.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-semibold text-slate-800">{dev.name}</p>
                  <p className="font-mono-time text-xs text-slate-400">{dev.token_preview}</p>
                </div>
                <span className="text-xs text-slate-500">
                  {formatDateShort(dev.registered_at, language)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Security Summary */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 flex items-start gap-3">
        <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-slate-900">{t.profile.securityTitle}</h2>
          <p className="mt-1 text-xs text-slate-500 leading-relaxed">
            {t.profile.securityDesc}
          </p>
        </div>
      </section>
    </div>
  );
}
