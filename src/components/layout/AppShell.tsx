import { ReactNode, useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Plus,
  LogOut,
  Menu,
  X,
  ChevronsUpDown,
} from 'lucide-react';
import { RiDashboard3Fill } from 'react-icons/ri';
import { BsCalendar3 } from 'react-icons/bs';
import { IoSettingsSharp } from 'react-icons/io5';
import { FaUserCircle } from 'react-icons/fa';
import { MdOutlineGTranslate } from 'react-icons/md';
import { format } from 'date-fns';
import { useAuthStore } from '@/store/authStore';
import { useTranslation } from '@/hooks/useTranslation';
import { NotificationBell } from '@/components/notification-bell/NotificationBell';
import { AppointmentFormModal } from '@/components/appointment-form/AppointmentFormModal';
import { TimeOfDay3DIcon } from '@/components/ui/TimeOfDay3DIcon';
import { IS_LIVE_API } from '@/services/apiClient';
import { authService } from '@/services/authService';
import { getDayPeriod } from '@/utils/dateUtils';

export function AppShell({ children }: { children: ReactNode }) {
  const { t, language, setLanguage } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();

  const [now, setNow] = useState<Date>(() => new Date());
  const [createOpen, setCreateOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  // Live clock tick every 15s for top-left time & day-period indicator
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  // Close Claude-style account popover on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const period = getDayPeriod(now);
  const periodLabel =
    period === 'morning'
      ? t.dayPeriods.morningLabel
      : period === 'afternoon'
        ? t.dayPeriods.afternoonLabel
        : period === 'evening'
          ? t.dayPeriods.eveningLabel
          : t.dayPeriods.nightLabel;

  const liveTimeText = format(now, 'HH:mm');

  // Primary nav: chỉ 2 màn chính, Settings/Profile nằm trong account popover phía dưới
  const primaryNav = [
    { to: '/', label: t.nav.dashboard, icon: RiDashboard3Fill, end: true },
    { to: '/calendar', label: t.nav.calendar, icon: BsCalendar3 },
  ];

  const requestLogout = () => {
    setAccountMenuOpen(false);
    setMobileNavOpen(false);
    setLogoutConfirmOpen(true);
  };

  const confirmLogout = async () => {
    setLogoutConfirmOpen(false);
    try {
      await authService.logout();
    } catch {
      // Clear local session even if server is unreachable
    }
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <a href="#main-content" className="skip-link">
        {language === 'vi' ? 'Bỏ qua đến nội dung' : 'Skip to content'}
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        {/* Top-left Atmospheric 3D Time-of-Day Header */}
        <div className="p-3 border-b border-slate-100">
          <div
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 transition-colors"
          >
            <TimeOfDay3DIcon period={period} size="md" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-sm font-bold tracking-tight text-slate-900 truncate">
                  {t.brand}
                </span>
                <span className="font-mono-time text-xs font-semibold px-1.5 py-0.5 rounded-md bg-white text-slate-700">
                  {liveTimeText}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] font-medium text-slate-600 truncate">
                {periodLabel}
              </p>
            </div>
          </div>
        </div>

        {/* Primary Action CTA */}
        <div className="p-4 pb-2">
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="sakuga-press flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            {t.nav.newAppointment}
          </button>
        </div>

        {/* Focused Primary Navigation */}
        <nav className="flex-1 space-y-1 px-3 py-2">
          {primaryNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-800'
                      : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Claude-style Bottom Account & Settings Trigger + Upward Popover */}
        <div className="relative border-t border-slate-100 p-3" ref={accountMenuRef}>
          {accountMenuOpen && (
            <div className="absolute bottom-full left-3 right-3 mb-2 rounded-xl border border-slate-200 bg-white p-1.5 z-50">
              <div className="px-3 py-2 border-b border-slate-100">
                <p className="truncate text-xs font-semibold text-slate-900">
                  {user?.email}
                </p>
                <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{user?.timezone}</span>
                  <span
                    className={`inline-flex items-center gap-1 font-medium ${
                      IS_LIVE_API ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        IS_LIVE_API ? 'bg-emerald-500' : 'bg-amber-500'
                      }`}
                    />
                    {IS_LIVE_API ? 'API' : 'Demo'}
                  </span>
                </div>
              </div>

              <div className="py-1 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    navigate('/settings');
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
                >
                  <IoSettingsSharp className="h-4 w-4 text-slate-500" />
                  <span>{t.nav.settings}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    navigate('/profile');
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
                >
                  <FaUserCircle className="h-4 w-4 text-slate-500" />
                  <span>{t.nav.profile}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setLanguage(language === 'en' ? 'vi' : 'en')}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
                >
                  <span className="flex items-center gap-2.5">
                    <MdOutlineGTranslate className="h-4 w-4 text-slate-500" />
                    {t.common.languageLabel}
                  </span>
                  <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                    {language.toUpperCase()}
                  </span>
                </button>
              </div>

              <div className="border-t border-slate-100 pt-1 mt-1">
                <button
                  type="button"
                  onClick={requestLogout}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-rose-700 transition-colors hover:bg-rose-50"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{t.nav.logout}</span>
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setAccountMenuOpen((prev) => !prev)}
            className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition ${
              accountMenuOpen ? 'bg-slate-100' : 'hover:bg-slate-100/80'
            }`}
            aria-expanded={accountMenuOpen}
            aria-label={t.nav.accountMenu}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
              {user?.avatar_initials || 'CB'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900">
                {user?.full_name}
              </p>
              <p className="truncate text-[11px] text-slate-500">{t.nav.settings}</p>
            </div>
            <ChevronsUpDown className="h-4 w-4 text-slate-400 shrink-0" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-slate-50 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
              aria-label={language === 'vi' ? 'Mở menu' : 'Open menu'}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2.5 lg:hidden">
              <TimeOfDay3DIcon period={period} size="sm" />
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold text-slate-900">{t.brand}</span>
                  <span className="font-mono-time text-[11px] font-semibold text-slate-500">
                    {liveTimeText}
                  </span>
                </div>
                <p className="text-[10px] font-medium text-slate-500 leading-none">
                  {periodLabel}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <NotificationBell />

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex lg:hidden items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              {t.common.create}
            </button>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto pb-20 lg:pb-8 outline-none">
          {children}
        </main>
      </div>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 flex w-72 flex-col bg-white p-4">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <TimeOfDay3DIcon period={period} size="sm" />
                <div>
                  <span className="font-bold text-slate-900 block text-sm">
                    {t.brand}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {periodLabel} • {liveTimeText}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="mt-4 flex-1 space-y-1">
              {primaryNav.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileNavOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                        isActive                         ? 'bg-indigo-50 text-indigo-800' : 'text-slate-600'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>

            <div className="border-t border-slate-100 pt-3 space-y-1">
              <NavLink
                to="/settings"
                onClick={() => setMobileNavOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                    isActive                     ? 'bg-indigo-50 text-indigo-800' : 'text-slate-600'
                  }`
                }
              >
                <IoSettingsSharp className="h-4 w-4" />
                {t.nav.settings}
              </NavLink>
              <NavLink
                to="/profile"
                onClick={() => setMobileNavOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                    isActive                     ? 'bg-indigo-50 text-indigo-800' : 'text-slate-600'
                  }`
                }
              >
                <FaUserCircle className="h-4 w-4" />
                {t.nav.profile}
              </NavLink>
              <button
                type="button"
                onClick={requestLogout}
                className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" />
                {t.nav.logout}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Logout Confirmation Modal */}
      {logoutConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-confirm-title"
            className="sakuga-arrive w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-rose-50 p-2.5 text-rose-600 shrink-0">
                <LogOut className="h-5 w-5" />
              </div>
              <div>
                <h3 id="logout-confirm-title" className="text-base font-bold text-slate-900">
                  {t.common.confirmLogoutTitle}
                </h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  {t.common.confirmLogoutDesc}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={confirmLogout}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                {t.common.confirmLogoutBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      <AppointmentFormModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
