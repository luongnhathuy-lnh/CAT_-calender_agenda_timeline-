import { RecurrenceEndType, RecurrenceFrequency } from '@prisma/client';

export interface RecurrenceInput {
  frequency: RecurrenceFrequency;
  interval: number;
  end_type: RecurrenceEndType;
  count?: number;
  end_date?: string;
}

export interface OccurrenceSlot {
  start_time: Date;
  end_time: Date;
}

const ROLLING_WINDOW_DAYS = 90;
const MAX_INSTANCES = 365;

function addMonthsClamped(date: Date, monthsToAdd: number): Date {
  const result = new Date(date.getTime());
  const originalDay = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + monthsToAdd);
  const daysInTargetMonth = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)
  ).getUTCDate();
  result.setUTCDate(Math.min(originalDay, daysInTargetMonth));
  return result;
}

function advanceDate(date: Date, frequency: RecurrenceFrequency, step: number): Date {
  if (frequency === 'daily') {
    return new Date(date.getTime() + step * 24 * 60 * 60 * 1000);
  }
  if (frequency === 'weekly') {
    return new Date(date.getTime() + step * 7 * 24 * 60 * 60 * 1000);
  }
  if (frequency === 'monthly') {
    return addMonthsClamped(date, step);
  }
  return new Date(date.getTime());
}

export function generateOccurrences(
  startTime: Date,
  endTime: Date,
  recurrence: RecurrenceInput
): OccurrenceSlot[] {
  const durationMs = endTime.getTime() - startTime.getTime();
  if (recurrence.frequency === 'none') {
    return [{ start_time: startTime, end_time: endTime }];
  }

  const interval = Math.max(1, recurrence.interval || 1);
  const rollingHorizonMs = startTime.getTime() + ROLLING_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const endDateLimitMs =
    recurrence.end_type === 'on_date' && recurrence.end_date
      ? new Date(`${recurrence.end_date}T23:59:59.999Z`).getTime()
      : rollingHorizonMs;

  const targetCount =
    recurrence.end_type === 'after_count'
      ? Math.min(Math.max(1, recurrence.count ?? 1), MAX_INSTANCES)
      : MAX_INSTANCES;

  const slots: OccurrenceSlot[] = [];

  for (let i = 0; i < targetCount; i++) {
    const occStart = advanceDate(startTime, recurrence.frequency, i * interval);
    if (recurrence.end_type === 'on_date' && occStart.getTime() > endDateLimitMs) {
      break;
    }
    if (recurrence.end_type === 'never' && occStart.getTime() > rollingHorizonMs) {
      break;
    }
    slots.push({
      start_time: occStart,
      end_time: new Date(occStart.getTime() + durationMs),
    });
  }

  return slots;
}
