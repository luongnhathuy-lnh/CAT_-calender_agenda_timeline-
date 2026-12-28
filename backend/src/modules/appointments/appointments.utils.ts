import { Appointment, Reminder, ReminderChannel } from '@prisma/client';

export function buildFutureReminders(
  startTime: Date,
  offsets: number[],
  channel: ReminderChannel,
  now: Date = new Date()
) {
  const uniqueOffsets = Array.from(new Set(offsets));
  const nowMs = now.getTime();

  return uniqueOffsets
    .map((offset) => {
      const remindAt = new Date(startTime.getTime() - offset * 60 * 1000);
      return {
        offset_minutes: offset,
        remind_at: remindAt,
        channel,
        status: 'pending' as const,
      };
    })
    .filter((r) => r.remind_at.getTime() > nowMs);
}

export function serializeReminder(r: Reminder) {
  return {
    id: r.id,
    appointment_id: r.appointment_id,
    offset_minutes: r.offset_minutes,
    remind_at: r.remind_at.toISOString(),
    channel: r.channel,
    status: r.status,
  };
}

export function serializeAppointment(
  appt: Appointment & { reminders?: Reminder[] }
) {
  return {
    id: appt.id,
    user_id: appt.user_id,
    series_id: appt.series_id ?? undefined,
    title: appt.title,
    description: appt.description,
    location: appt.location,
    start_time: appt.start_time.toISOString(),
    end_time: appt.end_time.toISOString(),
    category: appt.category,
    status: appt.status,
    recurrence: {
      frequency: appt.recurrence_frequency,
      interval: appt.recurrence_interval,
      end_type: appt.recurrence_end_type,
      count: appt.recurrence_count ?? undefined,
      end_date: appt.recurrence_end_date ?? undefined,
    },
    reminders: (appt.reminders ?? []).map(serializeReminder),
    created_at: appt.created_at.toISOString(),
    updated_at: appt.updated_at.toISOString(),
  };
}
