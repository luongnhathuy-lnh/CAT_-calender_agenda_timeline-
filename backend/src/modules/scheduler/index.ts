import { Appointment, NotificationSetting, Prisma, User } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { renewRollingRecurrences } from './rollingWindow.js';
import { createRealTransport } from './transport.js';
import { buildMorningDigestEmail, buildReminderEmail } from './emailTemplates.js';
import { appBaseUrl } from '../../config/env.js';

export interface PushPayload {
  userId: string;
  title: string;
  body: string;
  appointmentId?: string;
}

export interface EmailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface NotificationTransport {
  sendPush(payload: PushPayload): Promise<void>;
  sendEmail(payload: EmailPayload): Promise<void>;
}

export const defaultTransport: NotificationTransport = createRealTransport();

const REMINDER_BATCH_SIZE = 50;
const MAX_RETRY_COUNT = 3;
const WORKER_CONCURRENCY = 10;

interface ClaimedReminderRow {
  id: string;
}

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  const queue = [...items];
  const runners = Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length > 0) {
      const next = queue.shift();
      if (next !== undefined) {
        await worker(next);
      }
    }
  });
  await Promise.all(runners);
}

function getLocalDateAndTime(date: Date, timeZone: string): { localDate: string; localTime: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  const hour = get('hour') === '24' ? '00' : get('hour');
  return {
    localDate: `${get('year')}-${get('month')}-${get('day')}`,
    localTime: `${hour}:${get('minute')}`,
  };
}

function getLocalDayUtcBounds(localDate: string, timeZone: string): { startUtc: Date; endUtc: Date } {
  const [y, m, d] = localDate.split('-').map(Number);
  const approxUtc = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
  const tzString = approxUtc.toLocaleString('en-US', { timeZone });
  const utcString = approxUtc.toLocaleString('en-US', { timeZone: 'UTC' });
  const offsetMs = new Date(tzString).getTime() - new Date(utcString).getTime();

  const startUtc = new Date(approxUtc.getTime() - offsetMs);
  const endUtc = new Date(startUtc.getTime() + 24 * 60 * 60 * 1000 - 1);
  return { startUtc, endUtc };
}

export async function processDueReminders(
  transport: NotificationTransport,
  now: Date = new Date()
): Promise<number> {
  let sentCount = 0;
  const attemptedThisTick = new Set<string>();

  // Drain all due pending reminders in batches
  while (true) {
    const excludeList = Array.from(attemptedThisTick);
    const claimedIds = await prisma.$transaction(async (tx) => {
      const rows =
        excludeList.length > 0
          ? await tx.$queryRaw<ClaimedReminderRow[]>`
              SELECT id
              FROM reminders
              WHERE status = 'pending'::"ReminderStatus"
                AND remind_at <= ${now}
                AND id <> ALL(${excludeList}::uuid[])
              ORDER BY remind_at ASC
              LIMIT ${REMINDER_BATCH_SIZE}
              FOR UPDATE SKIP LOCKED
            `
          : await tx.$queryRaw<ClaimedReminderRow[]>`
              SELECT id
              FROM reminders
              WHERE status = 'pending'::"ReminderStatus"
                AND remind_at <= ${now}
              ORDER BY remind_at ASC
              LIMIT ${REMINDER_BATCH_SIZE}
              FOR UPDATE SKIP LOCKED
            `;

      if (rows.length === 0) return [];

      const ids = rows.map((r) => r.id);
      await tx.reminder.updateMany({
        where: { id: { in: ids } },
        data: { status: 'processing' },
      });
      return ids;
    });

    if (claimedIds.length === 0) break;
    claimedIds.forEach((id) => attemptedThisTick.add(id));

    const reminders = await prisma.reminder.findMany({
      where: { id: { in: claimedIds } },
      include: {
        appointment: {
          include: {
            user: {
              include: { notification_setting: true },
            },
          },
        },
      },
    });

    await runWithConcurrency(reminders, WORKER_CONCURRENCY, async (rem) => {
      const appt = rem.appointment;
      if (appt.status !== 'scheduled') {
        await prisma.reminder.update({
          where: { id: rem.id },
          data: { status: 'cancelled' },
        });
        return;
      }

      const user = appt.user;
      const settings = user.notification_setting;
      const pushAllowed = settings ? settings.push_enabled : true;
      const emailAllowed = settings ? settings.email_enabled : true;

      const title = `Reminder: ${appt.title}`;
      const body = `Starts in ${rem.offset_minutes} minutes`;

      try {
        if ((rem.channel === 'push' || rem.channel === 'both') && pushAllowed) {
          await transport.sendPush({
            userId: user.id,
            title,
            body,
            appointmentId: appt.id,
          });
        }
        if ((rem.channel === 'email' || rem.channel === 'both') && emailAllowed) {
          const email = buildReminderEmail({
            title: appt.title,
            offsetMinutes: rem.offset_minutes,
            location: appt.location || undefined,
            appointmentId: appt.id,
            appUrl: appBaseUrl,
          });
          await transport.sendEmail({
            to: user.email,
            subject: email.subject,
            text: email.text,
            html: email.html,
          });
        }

        await prisma.$transaction([
          prisma.reminder.update({
            where: { id: rem.id },
            data: { status: 'sent', sent_at: now },
          }),
          prisma.inAppNotification.create({
            data: {
              user_id: user.id,
              type: 'reminder',
              title,
              body,
              appointment_id: appt.id,
              read: false,
            },
          }),
        ]);
        sentCount += 1;
      } catch {
        const nextRetry = rem.retry_count + 1;
        await prisma.reminder.update({
          where: { id: rem.id },
          data: {
            retry_count: nextRetry,
            status: nextRetry >= MAX_RETRY_COUNT ? 'failed' : 'pending',
          },
        });
      }
    });

    if (claimedIds.length < REMINDER_BATCH_SIZE) break;
  }

  return sentCount;
}

type SettingWithUser = NotificationSetting & { user: User };

export async function processMorningDigests(
  transport: NotificationTransport,
  now: Date = new Date()
): Promise<number> {
  const settingsList = await prisma.notificationSetting.findMany({
    where: { morning_summary_enabled: true },
    include: { user: true },
  });

  // Group users by (timezone, morning_summary_time) matching current local minute
  const groups = new Map<string, { timezone: string; localDate: string; items: SettingWithUser[] }>();

  for (const setting of settingsList) {
    const { localDate, localTime } = getLocalDateAndTime(now, setting.user.timezone);
    if (localTime !== setting.morning_summary_time) continue;

    const key = `${setting.user.timezone}|${localDate}`;
    const existingGroup = groups.get(key);
    if (existingGroup) {
      existingGroup.items.push(setting);
    } else {
      groups.set(key, {
        timezone: setting.user.timezone,
        localDate,
        items: [setting],
      });
    }
  }

  let sentCount = 0;

  for (const group of groups.values()) {
    const groupUserIds = group.items.map((s) => s.user.id);

    // Batch check already dispatched users for this local date
    const existingLogs = await prisma.digestDispatchLog.findMany({
      where: {
        user_id: { in: groupUserIds },
        local_date: group.localDate,
      },
      select: { user_id: true },
    });
    const dispatchedSet = new Set(existingLogs.map((l) => l.user_id));

    const pendingItems = group.items.filter((s) => !dispatchedSet.has(s.user.id));
    if (pendingItems.length === 0) continue;

    const pendingUserIds = pendingItems.map((s) => s.user.id);
    const { startUtc, endUtc } = getLocalDayUtcBounds(group.localDate, group.timezone);

    // Batch query all scheduled appointments for this timezone group
    const groupAppts = await prisma.appointment.findMany({
      where: {
        user_id: { in: pendingUserIds },
        status: 'scheduled',
        start_time: { gte: startUtc, lte: endUtc },
      },
      orderBy: { start_time: 'asc' },
    });

    const apptsByUser = new Map<string, Appointment[]>();
    for (const appt of groupAppts) {
      const list = apptsByUser.get(appt.user_id);
      if (list) list.push(appt);
      else apptsByUser.set(appt.user_id, [appt]);
    }

    await runWithConcurrency(pendingItems, WORKER_CONCURRENCY, async (setting) => {
      const user = setting.user;
      const todaysAppts = apptsByUser.get(user.id) ?? [];

      if (todaysAppts.length === 0) {
        try {
          await prisma.digestDispatchLog.create({
            data: {
              user_id: user.id,
              local_date: group.localDate,
              channel: 'none',
              status: 'skipped_empty',
            },
          });
        } catch (err) {
          if (
            err instanceof Prisma.PrismaClientKnownRequestError &&
            (err.code === 'P2002' || err.code === 'P2003')
          ) {
            return;
          }
          throw err;
        }
        return;
      }

      const summaryLines = todaysAppts.map((a) => `- ${a.title}`).join('\n');
      const title = `Morning Digest (${group.localDate})`;
      const body = `You have ${todaysAppts.length} appointment(s) today:\n${summaryLines}`;

      const channels: string[] = [];
      if (setting.push_enabled) {
        await transport.sendPush({ userId: user.id, title, body });
        channels.push('push');
      }
      if (setting.email_enabled) {
        const email = buildMorningDigestEmail({
          localDate: group.localDate,
          titles: todaysAppts.map((a) => a.title),
          appUrl: appBaseUrl,
        });
        await transport.sendEmail({
          to: user.email,
          subject: email.subject,
          text: email.text,
          html: email.html,
        });
        channels.push('email');
      }

      try {
        await prisma.$transaction([
          prisma.digestDispatchLog.create({
            data: {
              user_id: user.id,
              local_date: group.localDate,
              channel: channels.join('+') || 'none',
              status: 'sent',
            },
          }),
          prisma.inAppNotification.create({
            data: {
              user_id: user.id,
              type: 'morning_digest',
              title,
              body,
              read: false,
            },
          }),
        ]);
        sentCount += 1;
      } catch (err) {
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          (err.code === 'P2002' || err.code === 'P2003')
        ) {
          return;
        }
        throw err;
      }
    });
  }

  return sentCount;
}

export async function runSchedulerTick(
  transport: NotificationTransport = defaultTransport,
  now: Date = new Date()
): Promise<void> {
  await processDueReminders(transport, now);
  await processMorningDigests(transport, now);
  // Once per day at 00:00 UTC, extend rolling 90-day recurring series
  if (now.getUTCHours() === 0 && now.getUTCMinutes() === 0) {
    await renewRollingRecurrences(now);
  }
}
