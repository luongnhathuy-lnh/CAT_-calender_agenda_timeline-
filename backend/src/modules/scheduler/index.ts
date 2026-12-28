import { Prisma } from '@prisma/client';
import { prisma } from '../../db/prisma.js';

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
}

export interface NotificationTransport {
  sendPush(payload: PushPayload): Promise<void>;
  sendEmail(payload: EmailPayload): Promise<void>;
}

export const defaultTransport: NotificationTransport = {
  async sendPush(payload) {
    console.log(`[push] -> user=${payload.userId} title="${payload.title}"`);
  },
  async sendEmail(payload) {
    console.log(`[email] -> to=${payload.to} subject="${payload.subject}"`);
  },
};

interface ClaimedReminderRow {
  id: string;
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
  // Find UTC instant for localDate 00:00:00 and 23:59:59.999 in `timeZone`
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
  // Atomically claim due pending reminders using FOR UPDATE SKIP LOCKED
  const claimedIds = await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<ClaimedReminderRow[]>`
      SELECT id
      FROM reminders
      WHERE status = 'pending'::"ReminderStatus"
        AND remind_at <= ${now}
      ORDER BY remind_at ASC
      LIMIT 50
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

  if (claimedIds.length === 0) return 0;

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

  let sentCount = 0;

  for (const rem of reminders) {
    const appt = rem.appointment;
    if (appt.status !== 'scheduled') {
      await prisma.reminder.update({
        where: { id: rem.id },
        data: { status: 'cancelled' },
      });
      continue;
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
        await transport.sendEmail({
          to: user.email,
          subject: `[CAT] ${title}`,
          text: body,
        });
      }

      await prisma.reminder.update({
        where: { id: rem.id },
        data: { status: 'sent', sent_at: now },
      });
      sentCount += 1;
    } catch {
      await prisma.reminder.update({
        where: { id: rem.id },
        data: { status: 'failed' },
      });
    }
  }

  return sentCount;
}

export async function processMorningDigests(
  transport: NotificationTransport,
  now: Date = new Date()
): Promise<number> {
  const settingsList = await prisma.notificationSetting.findMany({
    where: { morning_summary_enabled: true },
    include: { user: true },
  });

  let sentCount = 0;

  for (const setting of settingsList) {
    const user = setting.user;
    const { localDate, localTime } = getLocalDateAndTime(now, user.timezone);

    if (localTime !== setting.morning_summary_time) {
      continue;
    }

    const alreadyLogged = await prisma.digestDispatchLog.findUnique({
      where: { user_id_local_date: { user_id: user.id, local_date: localDate } },
    });
    if (alreadyLogged) {
      continue;
    }

    const { startUtc, endUtc } = getLocalDayUtcBounds(localDate, user.timezone);
    const todaysAppts = await prisma.appointment.findMany({
      where: {
        user_id: user.id,
        status: 'scheduled',
        start_time: { gte: startUtc, lte: endUtc },
      },
      orderBy: { start_time: 'asc' },
    });

    if (todaysAppts.length === 0) {
      try {
        await prisma.digestDispatchLog.create({
          data: {
            user_id: user.id,
            local_date: localDate,
            channel: 'none',
            status: 'skipped_empty',
          },
        });
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          continue;
        }
        throw err;
      }
      continue;
    }

    const summaryLines = todaysAppts.map((a) => `- ${a.title}`).join('\n');
    const title = `Morning Digest (${localDate})`;
    const body = `You have ${todaysAppts.length} appointment(s) today:\n${summaryLines}`;

    const channels: string[] = [];
    if (setting.push_enabled) {
      await transport.sendPush({ userId: user.id, title, body });
      channels.push('push');
    }
    if (setting.email_enabled) {
      await transport.sendEmail({ to: user.email, subject: `[CAT] ${title}`, text: body });
      channels.push('email');
    }

    try {
      await prisma.digestDispatchLog.create({
        data: {
          user_id: user.id,
          local_date: localDate,
          channel: channels.join('+') || 'none',
          status: 'sent',
        },
      });
      sentCount += 1;
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        continue;
      }
      throw err;
    }
  }

  return sentCount;
}

export async function runSchedulerTick(
  transport: NotificationTransport = defaultTransport,
  now: Date = new Date()
): Promise<void> {
  await processDueReminders(transport, now);
  await processMorningDigests(transport, now);
}
