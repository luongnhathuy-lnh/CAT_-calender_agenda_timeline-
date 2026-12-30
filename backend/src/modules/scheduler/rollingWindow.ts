import { RecurrenceFrequency } from '@prisma/client';
import { prisma } from '../../db/prisma.js';

const ROLLING_WINDOW_DAYS = 90;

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

/**
 * Extends all active `end_type = 'never'` recurring series so they always cover
 * at least 90 days ahead from `now`.
 */
export async function renewRollingRecurrences(now: Date = new Date()): Promise<number> {
  const horizonMs = now.getTime() + ROLLING_WINDOW_DAYS * 24 * 60 * 60 * 1000;

  const seriesRows = await prisma.appointment.findMany({
    where: {
      series_id: { not: null },
      recurrence_end_type: 'never',
      recurrence_frequency: { not: 'none' },
      status: 'scheduled',
    },
    distinct: ['series_id'],
    select: { series_id: true },
  });

  let createdTotal = 0;

  for (const { series_id } of seriesRows) {
    if (!series_id) continue;

    const latest = await prisma.appointment.findFirst({
      where: { series_id },
      orderBy: { start_time: 'desc' },
    });
    if (!latest) continue;

    const durationMs = latest.end_time.getTime() - latest.start_time.getTime();
    const interval = Math.max(1, latest.recurrence_interval || 1);
    const toCreate = [];

    let step = 1;
    while (step <= 365) {
      const nextStart = advanceDate(latest.start_time, latest.recurrence_frequency, step * interval);
      if (nextStart.getTime() > horizonMs) break;
      toCreate.push({
        user_id: latest.user_id,
        series_id,
        title: latest.title,
        description: latest.description,
        location: latest.location,
        start_time: nextStart,
        end_time: new Date(nextStart.getTime() + durationMs),
        category: latest.category,
        status: 'scheduled' as const,
        recurrence_frequency: latest.recurrence_frequency,
        recurrence_interval: latest.recurrence_interval,
        recurrence_end_type: 'never' as const,
      });
      step += 1;
    }

    if (toCreate.length > 0) {
      await prisma.appointment.createMany({ data: toCreate });
      createdTotal += toCreate.length;
    }
  }

  return createdTotal;
}
