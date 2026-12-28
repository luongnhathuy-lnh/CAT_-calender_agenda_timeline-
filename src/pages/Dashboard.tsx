import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sun,
  Calendar,
  Clock,
  MapPin,
  Settings as SettingsIcon,
  ArrowRight,
  Repeat,
} from 'lucide-react';
import { parseISO } from 'date-fns';
import { useAppointments, useAppointmentMutations } from '@/hooks/useAppointments';
import { useNotificationSettings } from '@/hooks/useNotificationSettings';
import { useTranslation } from '@/hooks/useTranslation';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';
import {
  CATEGORY_STYLES,
  formatDateLong,
  formatDateShort,
  formatTime,
  formatTimeRange,
  getDayPeriod,
  isAppointmentThisWeek,
  isAppointmentToday,
} from '@/utils/dateUtils';
import { buildMorningDigest } from '@/utils/digestFormatter';
import { CategoryBadge, StatusBadge } from '@/components/calendar/CategoryBadge';
import { AppointmentFormModal } from '@/components/appointment-form/AppointmentFormModal';
import { Appointment } from '@/types';

export function Dashboard() {
  const { t, language } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const addToast = useUiStore((s) => s.addToast);

  const { data: appointments = [], isLoading } = useAppointments();
  const { data: settings } = useNotificationSettings();
  const { updateAppointment } = useAppointmentMutations();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAppt, setEditingAppt] = useState<Appointment | null>(null);

  const todayList = appointments
    .filter((a) => isAppointmentToday(a.start_time))
    .sort((a, b) => parseISO(a.start_time).getTime() - parseISO(b.start_time).getTime());

  const nowMs = Date.now();
  const nextUp =
    todayList.find(
      (a) => a.status === 'scheduled' && parseISO(a.end_time).getTime() >= nowMs
    ) || todayList.find((a) => a.status === 'scheduled');

  const weekUpcoming = appointments
    .filter(
      (a) =>
        isAppointmentThisWeek(a.start_time) &&
        !isAppointmentToday(a.start_time) &&
        a.status === 'scheduled'
    )
    .sort((a, b) => parseISO(a.start_time).getTime() - parseISO(b.start_time).getTime());

  const activeDigest = buildMorningDigest(appointments, language, user?.full_name);

  const period = getDayPeriod();
  const greeting =
    period === 'morning'
      ? t.dayPeriods.morning
      : period === 'afternoon'
        ? t.dayPeriods.afternoon
        : period === 'evening'
          ? t.dayPeriods.evening
          : t.dayPeriods.night;

  const handleQuickComplete = async (appt: Appointment) => {
    await updateAppointment.mutateAsync({
      id: appt.id,
      payload: { status: 'completed' },
    });
    addToast(language === 'vi' ? 'Đã đánh dấu hoàn thành' : 'Marked as completed');
  };

  return (
    <div className="space-y-8">
      {/* Header: Immediate Date & Greeting */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            {formatDateLong(new Date(), language)}
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">
            {greeting}, {user?.full_name}
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/calendar"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100"
          >
            <Calendar className="h-4 w-4 text-slate-500" />
            {t.dashboard.openFullCalendar}
          </Link>
        </div>
      </div>

      {/* Primary Focus: What is happening Today & Next Up first */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.8fr)_minmax(260px,0.8fr)] gap-8 items-start">
        {/* Main Column (2/3): Next Up Hero + Today's Chronological Agenda */}
        <div className="space-y-7">
          {/* Next Up Spotlight Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2 mb-4">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-800">
                {t.dashboard.nextUpLabel}
              </span>
              {nextUp && (
                <span className="font-mono-time text-sm font-semibold text-indigo-700">
                  {t.dashboard.startsIn} {formatTime(nextUp.start_time, language)}
                </span>
              )}
            </div>

            {nextUp ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                <div className="space-y-1.5 min-w-0">
                  <Link
                    to={`/appointments/${nextUp.id}`}
                    className="block text-2xl font-semibold text-slate-900 hover:text-indigo-700"
                  >
                    {nextUp.title}
                  </Link>
                  <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600">
                    <span className="font-mono-time inline-flex items-center gap-1.5 font-semibold text-slate-800">
                      <Clock className="h-3.5 w-3.5 text-indigo-600" />
                      {formatTimeRange(nextUp.start_time, nextUp.end_time)}
                    </span>
                    {nextUp.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {nextUp.location}
                      </span>
                    )}
                    <CategoryBadge category={nextUp.category} />
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleQuickComplete(nextUp)}
                    className="sakuga-press rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
                  >
                    {t.dashboard.markComplete}
                  </button>
                  <Link
                    to={`/appointments/${nextUp.id}`}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    {t.common.viewDetails}
                  </Link>
                </div>
              </div>
            ) : (
              <p className="text-base text-slate-600 py-1">
                {t.dashboard.noNextUp}
              </p>
            )}
          </div>

          {/* Today's Agenda */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-slate-900">
                  {t.dashboard.todayTimeline}
                </h2>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 font-mono-time">
                  {todayList.length}
                </span>
              </div>
              <Link
                to="/calendar"
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                {t.nav.calendar}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {isLoading ? (
              <p className="py-8 text-center text-sm text-slate-400">{t.common.loading}</p>
            ) : todayList.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  {t.dashboard.emptyToday}
                </p>
                <p className="mt-1 text-xs text-slate-500">{t.dashboard.emptyTodaySub}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {todayList.map((appt) => {
                  const style = CATEGORY_STYLES[appt.category];
                  return (
                    <div
                      key={appt.id}
                      className={`rounded-lg border border-slate-200 border-l-4 ${style.border} p-4 transition-colors hover:bg-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3`}
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-time text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
                            {formatTimeRange(appt.start_time, appt.end_time)}
                          </span>
                          <CategoryBadge category={appt.category} />
                          <StatusBadge status={appt.status} />
                          {appt.recurrence?.frequency !== 'none' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600">
                              <Repeat className="h-3 w-3" />
                              {t.recurrence[appt.recurrence.frequency]}
                            </span>
                          )}
                        </div>
                        <Link
                          to={`/appointments/${appt.id}`}
                          className="block text-sm font-bold text-slate-900 hover:text-indigo-600 truncate"
                        >
                          {appt.title}
                        </Link>
                        {appt.location && (
                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{appt.location}</span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {appt.status === 'scheduled' && (
                          <button
                            type="button"
                            onClick={() => handleQuickComplete(appt)}
                            className="sakuga-press rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
                          >
                            {t.dashboard.markComplete}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAppt(appt);
                            setModalOpen(true);
                          }}
                          className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100"
                        >
                          {t.common.edit}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Side Column (1/3): Upcoming This Week + Passive Morning Brief Status + Compact Stats */}
        <div className="space-y-7">
          {/* Upcoming This Week */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">
              {t.dashboard.weekUpcoming}
            </h2>
            {weekUpcoming.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                {t.dashboard.emptyWeek}
              </p>
            ) : (
              <div className="space-y-2.5">
                {weekUpcoming.slice(0, 5).map((appt) => (
                  <Link
                    key={appt.id}
                    to={`/appointments/${appt.id}`}
                    className="block border-t border-slate-200 py-3 transition-colors hover:bg-slate-50"
                  >
                    <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
                      <span>{formatDateShort(appt.start_time, language)}</span>
                      <span className="font-mono-time">
                        {formatTimeRange(appt.start_time, appt.end_time)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-900 truncate">
                      {appt.title}
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <CategoryBadge category={appt.category} />
                      <span className="text-[11px] text-slate-400">
                        {appt.reminders.length}{' '}
                        {language === 'vi' ? 'nhắc nhở' : 'reminders'}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Passive Automated Morning Brief Card (No self-send button) */}
          <div className="border-t border-slate-300 pt-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                <Sun className="h-4 w-4 text-indigo-700" />
                {t.dashboard.digestTitle}
              </span>
              <Link
                to="/settings"
                className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-700 hover:text-indigo-800"
              >
                <SettingsIcon className="h-3.5 w-3.5" />
                {t.dashboard.openSettings}
              </Link>
            </div>
            <p className="font-mono-time text-sm font-medium text-slate-600">
              {settings?.morning_summary_enabled
                ? `${t.dashboard.digestAutoActive} ${settings.morning_summary_time} (${user?.timezone})`
                : t.dashboard.digestDisabled}
            </p>
            <p className="text-sm text-slate-600 leading-relaxed">
              {activeDigest.summaryLine}
            </p>
          </div>
        </div>
      </div>

      <AppointmentFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        appointment={editingAppt}
      />
    </div>
  );
}
