import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  AlignLeft,
  BellRing,
  Pencil,
  Trash2,
  CheckCircle2,
  XCircle,
  Repeat,
} from 'lucide-react';
import { useAppointmentDetail, useAppointmentMutations } from '@/hooks/useAppointments';
import { useTranslation } from '@/hooks/useTranslation';
import { useUiStore } from '@/store/uiStore';
import {
  formatDateLong,
  formatDateShort,
  formatRecurrenceSummary,
  formatTime,
  formatTimeRange,
} from '@/utils/dateUtils';
import { CategoryBadge, StatusBadge } from '@/components/calendar/CategoryBadge';
import { AppointmentFormModal } from '@/components/appointment-form/AppointmentFormModal';

export function AppointmentDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t, language } = useTranslation();
  const addToast = useUiStore((s) => s.addToast);

  const { data: appointment, isLoading } = useAppointmentDetail(id);
  const { updateAppointment, deleteAppointment } = useAppointmentMutations();

  const [editOpen, setEditOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
        {t.common.loading}
      </div>
    );
  }

  if (!appointment) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center space-y-4">
        <p className="text-base font-semibold text-slate-800">
          {language === 'vi' ? 'Không tìm thấy lịch hẹn' : 'Appointment not found'}
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
        >
          {t.common.back}
        </button>
      </div>
    );
  }

  const handleStatusChange = async (status: 'completed' | 'cancelled') => {
    await updateAppointment.mutateAsync({ id: appointment.id, payload: { status } });
    addToast(
      status === 'completed'
        ? language === 'vi'
          ? 'Đã đánh dấu hoàn thành'
          : 'Appointment completed'
        : language === 'vi'
          ? 'Đã hủy lịch hẹn'
          : 'Appointment cancelled'
    );
  };

  const handleDelete = async () => {
    try {
      await deleteAppointment.mutateAsync(appointment.id);
      setConfirmDeleteOpen(false);
      addToast(language === 'vi' ? 'Đã xóa lịch hẹn' : 'Appointment deleted', 'info');
      navigate('/');
    } catch {
      setConfirmDeleteOpen(false);
      addToast(
        language === 'vi' ? 'Không thể xóa lịch hẹn. Vui lòng thử lại.' : 'Failed to delete appointment.',
        'error'
      );
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        {t.common.back}
      </button>

      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-7">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <CategoryBadge category={appointment.category} />
              <StatusBadge status={appointment.status} />
              {appointment.recurrence?.frequency !== 'none' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                  <Repeat className="h-3 w-3" />
                  {formatRecurrenceSummary(appointment.recurrence, language)}
                </span>
              )}
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
              {appointment.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Pencil className="h-3.5 w-3.5" />
              {t.common.edit}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t.common.delete}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-0 border-y border-slate-200 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          <div className="py-4 md:pr-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Calendar className="h-3.5 w-3.5 text-indigo-600" />
              {t.detail.scheduleTime}
            </div>
            <p className="text-sm font-semibold text-slate-900 capitalize">
              {formatDateLong(appointment.start_time, language)}
            </p>
            <p className="font-mono-time inline-flex items-center gap-1.5 text-sm text-indigo-700 font-semibold">
              <Clock className="h-4 w-4" />
              {formatTimeRange(appointment.start_time, appointment.end_time)}
            </p>
          </div>

          <div className="py-4 md:px-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <MapPin className="h-3.5 w-3.5 text-indigo-600" />
              {t.detail.location}
            </div>
            <p className="text-sm font-medium text-slate-800">
              {appointment.location || t.common.noLocation}
            </p>
          </div>

          <div className="py-4 md:pl-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Repeat className="h-3.5 w-3.5 text-indigo-600" />
              {t.detail.recurrenceSection}
            </div>
            <p className="text-sm font-medium text-slate-800">
              {formatRecurrenceSummary(appointment.recurrence, language)}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <AlignLeft className="h-3.5 w-3.5 text-indigo-600" />
            {t.detail.notes}
          </div>
          <p className="border-l-2 border-slate-300 bg-slate-50 p-4 text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
            {appointment.description || t.common.noNotes}
          </p>
        </div>

        {/* Reminders Timeline */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <BellRing className="h-3.5 w-3.5 text-amber-600" />
            {t.detail.remindersSection}
          </div>

          {appointment.reminders.length === 0 ? (
            <p className="text-sm text-slate-500">{t.detail.noReminders}</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {appointment.reminders.map((rem) => (
                <div
                  key={rem.id}
                  className="flex items-center justify-between border-t border-slate-200 px-1 py-3"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      {t.reminders[rem.offset_minutes]}
                    </p>
                    <p className="mt-0.5 font-mono-time text-[11px] text-slate-500">
                      {t.detail.remindAt}: {formatDateShort(rem.remind_at, language)}{' '}
                      {formatTime(rem.remind_at, language)}
                    </p>
                  </div>
                  <div className="text-right space-y-1">
                    <span className="block rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                      {t.channels[rem.channel]}
                    </span>
                    <span
                      className={`block text-[11px] font-semibold ${
                        rem.status === 'sent'
                          ? 'text-emerald-600'
                          : rem.status === 'failed'
                            ? 'text-rose-600'
                            : 'text-amber-600'
                      }`}
                    >
                      {t.reminderStatus[rem.status]}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {appointment.status === 'scheduled' && (
          <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={() => handleStatusChange('completed')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              {t.dashboard.markComplete}
            </button>
            <button
              type="button"
              onClick={() => handleStatusChange('cancelled')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <XCircle className="h-4 w-4" />
              {t.dashboard.markCancelled}
            </button>
          </div>
        )}
      </div>

      {/* Delete Confirmation */}
      {confirmDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-appointment-title"
            className="sakuga-arrive w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <h3 id="delete-appointment-title" className="text-base font-bold text-slate-900">{t.common.confirmDelete}</h3>
            <p className="text-sm text-slate-500">{t.common.confirmDeleteDesc}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="sakuga-press rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-700"
              >
                {t.common.delete}
              </button>
            </div>
          </div>
        </div>
      )}

      <AppointmentFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        appointment={appointment}
      />
    </div>
  );
}
