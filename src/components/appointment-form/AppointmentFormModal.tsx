import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
import { X, BellRing, MapPin, AlignLeft, Tag, Repeat, AlertTriangle } from 'lucide-react';
import { useTranslation } from '@/hooks/useTranslation';
import {
  Appointment,
  AppointmentCategory,
  AppointmentFormPayload,
  AppointmentStatus,
  RecurrenceEndType,
  RecurrenceFrequency,
  ReminderChannel,
  ReminderOffsetMinutes,
} from '@/types';
import {
  fromLocalInputValue,
  toLocalInputValue,
  addMinutesIso,
  getTodayBaseIso,
} from '@/utils/dateUtils';
import { useAppointmentMutations, useAppointments } from '@/hooks/useAppointments';
import { useUiStore } from '@/store/uiStore';

interface AppointmentFormModalProps {
  open: boolean;
  onClose: () => void;
  appointment?: Appointment | null;
  defaultStartIso?: string;
}

const CATEGORIES: AppointmentCategory[] = ['meeting', 'work', 'personal', 'health', 'other'];
const STATUSES: AppointmentStatus[] = ['scheduled', 'completed', 'cancelled'];
const REMINDER_OFFSETS: ReminderOffsetMinutes[] = [15, 60, 1440];
const CHANNELS: ReminderChannel[] = ['push', 'email', 'both'];
const FREQUENCIES: RecurrenceFrequency[] = ['none', 'daily', 'weekly', 'monthly'];

export function AppointmentFormModal({
  open,
  onClose,
  appointment,
  defaultStartIso,
}: AppointmentFormModalProps) {
  const { t, language } = useTranslation();
  const addToast = useUiStore((s) => s.addToast);
  const { data: allAppointments = [] } = useAppointments();
  const { createAppointment, updateAppointment } = useAppointmentMutations();
  const [pendingOverlapValues, setPendingOverlapValues] = useState<FormValues | null>(null);

  const schema = useMemo(
    () =>
      z
        .object({
          title: z.string().trim().min(2, t.form.validation.titleRequired),
          start_time: z.string().min(1),
          end_time: z.string().min(1),
          location: z.string(),
          description: z.string(),
          category: z.enum(['meeting', 'work', 'personal', 'health', 'other']),
          status: z.enum(['scheduled', 'completed', 'cancelled']),
          recurrence_frequency: z.enum(['none', 'daily', 'weekly', 'monthly']),
          recurrence_interval: z.number().min(1).max(30),
          recurrence_end_type: z.enum(['never', 'after_count', 'on_date']),
          recurrence_count: z.number().min(1).max(60),
          recurrence_end_date: z.string(),
          reminder_offsets: z.array(z.union([z.literal(15), z.literal(60), z.literal(1440)])),
          reminder_channel: z.enum(['push', 'email', 'both']),
        })
        .refine(
          (data) => new Date(data.end_time).getTime() > new Date(data.start_time).getTime(),
          {
            message: t.form.validation.endAfterStart,
            path: ['end_time'],
          }
        ),
    [t]
  );

  type FormValues = z.infer<typeof schema>;

  const defaultStart = defaultStartIso || getTodayBaseIso(10, 0, 0);
  const defaultEnd = addMinutesIso(defaultStart, 60);
  const defaultEndDate = format(new Date(Date.now() + 30 * 86_400_000), 'yyyy-MM-dd');

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: '',
      start_time: toLocalInputValue(defaultStart),
      end_time: toLocalInputValue(defaultEnd),
      location: '',
      description: '',
      category: 'meeting',
      status: 'scheduled',
      recurrence_frequency: 'none',
      recurrence_interval: 1,
      recurrence_end_type: 'after_count',
      recurrence_count: 5,
      recurrence_end_date: defaultEndDate,
      reminder_offsets: [60, 15],
      reminder_channel: 'both',
    },
  });

  useEffect(() => {
    if (!open) return;
    setPendingOverlapValues(null);
    if (appointment) {
      reset({
        title: appointment.title,
        start_time: toLocalInputValue(appointment.start_time),
        end_time: toLocalInputValue(appointment.end_time),
        location: appointment.location,
        description: appointment.description,
        category: appointment.category,
        status: appointment.status,
        recurrence_frequency: appointment.recurrence?.frequency ?? 'none',
        recurrence_interval: appointment.recurrence?.interval ?? 1,
        recurrence_end_type: appointment.recurrence?.end_type ?? 'after_count',
        recurrence_count: appointment.recurrence?.count ?? 5,
        recurrence_end_date: appointment.recurrence?.end_date ?? defaultEndDate,
        reminder_offsets: appointment.reminders.map((r) => r.offset_minutes),
        reminder_channel: appointment.reminders[0]?.channel ?? 'both',
      });
    } else {
      const start = defaultStartIso || getTodayBaseIso(10, 0, 0);
      reset({
        title: '',
        start_time: toLocalInputValue(start),
        end_time: toLocalInputValue(addMinutesIso(start, 60)),
        location: '',
        description: '',
        category: 'meeting',
        status: 'scheduled',
        recurrence_frequency: 'none',
        recurrence_interval: 1,
        recurrence_end_type: 'after_count',
        recurrence_count: 5,
        recurrence_end_date: defaultEndDate,
        reminder_offsets: [60, 15],
        reminder_channel: 'both',
      });
    }
  }, [open, appointment, defaultStartIso, reset, defaultEndDate]);

  const selectedOffsets = watch('reminder_offsets');
  const selectedChannel = watch('reminder_channel');
  const recurrenceFreq = watch('recurrence_frequency');
  const recurrenceEndType = watch('recurrence_end_type');
  const watchedStart = watch('start_time');
  const watchedEnd = watch('end_time');

  const overlappingAppointments = useMemo(() => {
    if (!watchedStart || !watchedEnd) return [];
    const startMs = new Date(watchedStart).getTime();
    const endMs = new Date(watchedEnd).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return [];

    return allAppointments.filter((appt) => {
      if (appt.status !== 'scheduled') return false;
      if (appointment && appt.id === appointment.id) return false;
      const apptStart = new Date(appt.start_time).getTime();
      const apptEnd = new Date(appt.end_time).getTime();
      return apptStart < endMs && apptEnd > startMs;
    });
  }, [allAppointments, appointment, watchedStart, watchedEnd]);

  const toggleOffset = (offset: ReminderOffsetMinutes) => {
    const exists = selectedOffsets.includes(offset);
    setValue(
      'reminder_offsets',
      exists
        ? selectedOffsets.filter((o) => o !== offset)
        : [...selectedOffsets, offset]
    );
  };

  const saveAppointment = async (values: FormValues) => {
    const payload: AppointmentFormPayload = {
      title: values.title,
      description: values.description,
      location: values.location,
      start_time: fromLocalInputValue(values.start_time),
      end_time: fromLocalInputValue(values.end_time),
      category: values.category,
      status: values.status,
      recurrence: {
        frequency: values.recurrence_frequency,
        interval: values.recurrence_interval,
        end_type: values.recurrence_end_type,
        count:
          values.recurrence_end_type === 'after_count'
            ? values.recurrence_count
            : undefined,
        end_date:
          values.recurrence_end_type === 'on_date'
            ? values.recurrence_end_date
            : undefined,
      },
      reminder_offsets: values.reminder_offsets,
      reminder_channel: values.reminder_channel,
    };

    if (appointment) {
      await updateAppointment.mutateAsync({ id: appointment.id, payload });
      addToast(language === 'vi' ? 'Đã cập nhật lịch hẹn' : 'Appointment updated');
    } else {
      await createAppointment.mutateAsync(payload);
      addToast(
        values.recurrence_frequency !== 'none'
          ? language === 'vi'
            ? 'Đã tạo chuỗi lịch hẹn lặp lại'
            : 'Recurring appointment series created'
          : language === 'vi'
            ? 'Đã tạo lịch hẹn mới'
            : 'Appointment created'
      );
    }
    setPendingOverlapValues(null);
    onClose();
  };

  const onSubmit = async (values: FormValues) => {
    if (overlappingAppointments.length > 0) {
      setPendingOverlapValues(values);
      return;
    }
    await saveAppointment(values);
  };

  if (!open) return null;

  const intervalUnitLabel =
    recurrenceFreq === 'daily'
      ? t.recurrence.unitDay
      : recurrenceFreq === 'weekly'
        ? t.recurrence.unitWeek
        : t.recurrence.unitMonth;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="appointment-form-title"
        className="sakuga-arrive w-full max-w-xl rounded-xl border border-slate-200 bg-white overflow-hidden max-h-[92vh] flex flex-col"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 id="appointment-form-title" className="text-lg font-semibold text-slate-900">
            {appointment ? t.form.editTitle : t.form.createTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label={language === 'vi' ? 'Đóng hộp thoại' : 'Close dialog'}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="overflow-y-auto px-6 py-5 space-y-4">
          <div>
            <label htmlFor="appointment-title" className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t.form.titleLabel} *
            </label>
            <input
              id="appointment-title"
              type="text"
              {...register('title')}
              placeholder={t.form.titlePlaceholder}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {errors.title && (
              <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="appointment-start" className="block text-sm font-semibold text-slate-700 mb-1.5">
                {t.form.startTime}
              </label>
              <input
                id="appointment-start"
                type="datetime-local"
                {...register('start_time')}
                className="font-mono-time w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label htmlFor="appointment-end" className="block text-sm font-semibold text-slate-700 mb-1.5">
                {t.form.endTime}
              </label>
              <input
                id="appointment-end"
                type="datetime-local"
                {...register('end_time')}
                className="font-mono-time w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {errors.end_time && (
                <p className="mt-1 text-xs text-rose-600">{errors.end_time.message}</p>
              )}
            </div>
          </div>

          {overlappingAppointments.length > 0 && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <p className="font-semibold">
                  {language === 'vi'
                    ? `Trùng giờ với ${overlappingAppointments.length} lịch hẹn khác (vẫn có thể lưu):`
                    : `Overlaps with ${overlappingAppointments.length} existing appointment(s) (you can still save):`}
                </p>
                <p className="mt-0.5 text-amber-800">
                  {overlappingAppointments.map((a) => a.title).join(', ')}
                </p>
              </div>
            </div>
          )}

          {/* Recurrence / Repeat Section */}
          <div className="rounded-xl border border-slate-200 bg-indigo-50/35 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="appointment-frequency" className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                <Repeat className="h-3.5 w-3.5 text-indigo-600" />
                {t.recurrence.label}
              </label>

              <select
                id="appointment-frequency"
                {...register('recurrence_frequency')}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none"
              >
                {FREQUENCIES.map((freq) => (
                  <option key={freq} value={freq}>
                    {t.recurrence[freq]}
                  </option>
                ))}
              </select>
            </div>

            {recurrenceFreq !== 'none' && (
              <div className="space-y-3 border-t border-indigo-100 pt-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700">
                  <span className="font-medium">{t.recurrence.every}</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    {...register('recurrence_interval', { valueAsNumber: true })}
                    className="font-mono-time w-16 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                  <span className="font-medium">{intervalUnitLabel}</span>
                </div>

                <div className="space-y-2">
                  <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {t.recurrence.endCondition}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'after_count', label: t.recurrence.afterCount },
                        { id: 'on_date', label: t.recurrence.onDate },
                        { id: 'never', label: t.recurrence.never },
                      ] as { id: RecurrenceEndType; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setValue('recurrence_end_type', opt.id)}
                        aria-pressed={recurrenceEndType === opt.id}
                        className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition ${
                          recurrenceEndType === opt.id
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {recurrenceEndType === 'after_count' && (
                    <div className="flex items-center gap-2 pt-1 text-xs text-slate-700">
                      <input
                        type="number"
                        min={1}
                        max={60}
                        {...register('recurrence_count', { valueAsNumber: true })}
                        className="font-mono-time w-20 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                      />
                      <span>{t.recurrence.occurrences}</span>
                    </div>
                  )}

                  {recurrenceEndType === 'on_date' && (
                    <div className="pt-1">
                      <input
                        type="date"
                        {...register('recurrence_end_date')}
                        className="font-mono-time rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="appointment-category" className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 mb-1.5">
                <Tag className="h-3.5 w-3.5" />
                {t.form.category}
              </label>
              <select
                id="appointment-category"
                {...register('category')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t.categories[cat]}
                  </option>
                ))}
              </select>
            </div>

            {appointment && (
              <div>
                <label htmlFor="appointment-status" className="block text-sm font-semibold text-slate-700 mb-1.5">
                  {t.form.status}
                </label>
                <select
                  id="appointment-status"
                  {...register('status')}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  {STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {t.statuses[st]}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="appointment-location" className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 mb-1.5">
              <MapPin className="h-3.5 w-3.5" />
              {t.form.location}
            </label>
            <input
              id="appointment-location"
              type="text"
              {...register('location')}
              placeholder={t.form.locationPlaceholder}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="appointment-description" className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 mb-1.5">
              <AlignLeft className="h-3.5 w-3.5" />
              {t.form.description}
            </label>
            <textarea
              id="appointment-description"
              rows={3}
              {...register('description')}
              placeholder={t.form.descriptionPlaceholder}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              <BellRing className="h-3.5 w-3.5 text-indigo-600" />
              {t.form.remindersLabel}
            </div>
            <div className="flex flex-wrap gap-2">
              {REMINDER_OFFSETS.map((offset) => {
                const active = selectedOffsets.includes(offset);
                return (
                  <button
                    key={offset}
                    type="button"
                    onClick={() => toggleOffset(offset)}
                    aria-pressed={active}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {t.reminders[offset]}
                  </button>
                );
              })}
            </div>

            <div className="pt-1">
              <span className="block text-[11px] font-medium text-slate-500 mb-1.5">
                {t.form.channelLabel}
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                {CHANNELS.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setValue('reminder_channel', ch)}
                    aria-pressed={selectedChannel === ch}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                      selectedChannel === ch
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {t.channels[ch]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="sakuga-press rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
            >
              {isSubmitting
                ? t.common.saving
                : appointment
                  ? t.common.save
                  : t.common.create}
            </button>
          </div>
        </form>
      </div>

      {pendingOverlapValues && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="overlap-confirm-title"
            className="sakuga-arrive w-full max-w-sm rounded-xl border border-amber-200 bg-white p-6 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600 shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 id="overlap-confirm-title" className="text-base font-bold text-slate-900">
                  {language === 'vi' ? 'Xác nhận đặt lịch trùng giờ' : 'Confirm overlapping appointment'}
                </h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  {language === 'vi'
                    ? `Khung giờ này bị trùng với: ${overlappingAppointments.map((a) => a.title).join(', ')}. Bạn vẫn muốn lưu lịch hẹn này chứ?`
                    : `This time overlaps with: ${overlappingAppointments.map((a) => a.title).join(', ')}. Do you still want to save?`}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingOverlapValues(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {language === 'vi' ? 'Chọn lại giờ' : 'Change time'}
              </button>
              <button
                type="button"
                onClick={() => void saveAppointment(pendingOverlapValues)}
                className="sakuga-press rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-700"
              >
                {language === 'vi' ? 'Vẫn lưu lịch hẹn' : 'Save anyway'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
