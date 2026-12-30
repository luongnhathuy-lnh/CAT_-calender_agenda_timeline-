import crypto from 'node:crypto';
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../src/db/prisma.js';
import {
  NotificationTransport,
  processDueReminders,
  processMorningDigests,
} from '../src/modules/scheduler/index.js';
import { renewRollingRecurrences } from '../src/modules/scheduler/rollingWindow.js';

const TEST_PREFIX = `t63-sched-${Date.now()}`;

describe('Worker Batch, Concurrency, Retry & Rolling Window (HB-03 — Test-first)', () => {
  let userAId: string;
  let userBId: string;

  before(async () => {
    const userA = await prisma.user.create({
      data: {
        email: `${TEST_PREFIX}-a@cat.dev`,
        password_hash: 'hash',
        full_name: 'Batch User A',
        timezone: 'Asia/Ho_Chi_Minh',
        notification_setting: {
          create: {
            morning_summary_enabled: true,
            morning_summary_time: '07:15',
            push_enabled: true,
            email_enabled: true,
          },
        },
      },
    });
    userAId = userA.id;

    const userB = await prisma.user.create({
      data: {
        email: `${TEST_PREFIX}-b@cat.dev`,
        password_hash: 'hash',
        full_name: 'Batch User B',
        timezone: 'Asia/Ho_Chi_Minh',
        notification_setting: {
          create: {
            morning_summary_enabled: true,
            morning_summary_time: '07:15',
            push_enabled: true,
            email_enabled: false,
          },
        },
      },
    });
    userBId = userB.id;
  });

  after(async () => {
    await prisma.user.deleteMany({
      where: { email: { startsWith: TEST_PREFIX } },
    });
    await prisma.$disconnect();
  });

  it('HB-03: processDueReminders drains >50 due reminders in batches in a single tick', async () => {
    const pastRemindAt = new Date('2025-01-01T00:00:00.000Z');
    const apptStart = new Date('2025-01-01T01:00:00.000Z');
    const apptEnd = new Date('2025-01-01T02:00:00.000Z');

    const appt = await prisma.appointment.create({
      data: {
        user_id: userAId,
        title: 'Batch Drain Test',
        start_time: apptStart,
        end_time: apptEnd,
        category: 'work',
        status: 'scheduled',
      },
    });

    await prisma.reminder.createMany({
      data: Array.from({ length: 55 }, () => ({
        appointment_id: appt.id,
        offset_minutes: 60,
        remind_at: pastRemindAt,
        channel: 'push' as const,
        status: 'pending' as const,
      })),
    });

    const sentPushIds: string[] = [];
    const transport: NotificationTransport = {
      async sendPush(p) {
        sentPushIds.push(p.appointmentId ?? '');
      },
      async sendEmail() {},
    };

    await processDueReminders(transport, new Date('2025-01-01T00:05:00.000Z'));

    const remainingPending = await prisma.reminder.count({
      where: { appointment_id: appt.id, status: 'pending' },
    });
    assert.equal(remainingPending, 0, 'All 55 due reminders should be drained in one tick');
    assert.equal(sentPushIds.length, 55);
  });

  it('HB-03 (H-02): Reminder retries up to 3 times before being marked failed', async () => {
    const appt = await prisma.appointment.create({
      data: {
        user_id: userAId,
        title: 'Retry Test Appt',
        start_time: new Date('2025-02-01T10:00:00.000Z'),
        end_time: new Date('2025-02-01T11:00:00.000Z'),
        category: 'meeting',
        status: 'scheduled',
      },
    });

    const reminder = await prisma.reminder.create({
      data: {
        appointment_id: appt.id,
        offset_minutes: 15,
        remind_at: new Date('2025-02-01T09:45:00.000Z'),
        channel: 'email',
        status: 'pending',
      },
    });

    const failingTransport: NotificationTransport = {
      async sendPush() {
        throw new Error('push temp error');
      },
      async sendEmail() {
        throw new Error('smtp temp error');
      },
    };

    const tickNow = new Date('2025-02-01T09:50:00.000Z');

    // Attempt 1 -> pending (retry_count = 1)
    await processDueReminders(failingTransport, tickNow);
    let r = await prisma.reminder.findUnique({ where: { id: reminder.id } });
    assert.equal(r?.retry_count, 1);
    assert.equal(r?.status, 'pending');

    // Attempt 2 -> pending (retry_count = 2)
    await processDueReminders(failingTransport, tickNow);
    r = await prisma.reminder.findUnique({ where: { id: reminder.id } });
    assert.equal(r?.retry_count, 2);
    assert.equal(r?.status, 'pending');

    // Attempt 3 -> failed (retry_count = 3)
    await processDueReminders(failingTransport, tickNow);
    r = await prisma.reminder.findUnique({ where: { id: reminder.id } });
    assert.equal(r?.retry_count, 3);
    assert.equal(r?.status, 'failed');
  });

  it('HB-03: Grouped Morning Digest sends for users with appointments and skips empty ones in same timezone batch', async () => {
    await prisma.appointment.create({
      data: {
        user_id: userAId,
        title: 'Morning Grouped Standup',
        start_time: new Date('2026-12-28T09:00:00+07:00'),
        end_time: new Date('2026-12-28T09:30:00+07:00'),
        category: 'meeting',
        status: 'scheduled',
      },
    });

    const pushUserIds: string[] = [];
    const emailTargets: string[] = [];
    const transport: NotificationTransport = {
      async sendPush(p) {
        pushUserIds.push(p.userId);
      },
      async sendEmail(e) {
        emailTargets.push(e.to);
      },
    };

    // 2026-12-28T07:15:00+07:00 === 2026-12-28T00:15:00.000Z
    await processMorningDigests(transport, new Date('2026-12-28T00:15:00.000Z'));

    assert.equal(pushUserIds.includes(userAId), true);
    assert.equal(emailTargets.includes(`${TEST_PREFIX}-a@cat.dev`), true);
    assert.equal(pushUserIds.includes(userBId), false);

    const logB = await prisma.digestDispatchLog.findUnique({
      where: { user_id_local_date: { user_id: userBId, local_date: '2026-12-28' } },
    });
    assert.equal(logB?.status, 'skipped_empty');
  });

  it('HB-03: renewRollingRecurrences extends never weekly series to 90 days without duplicates', async () => {
    const seriesId = crypto.randomUUID();
    const baseNow = new Date('2027-01-01T00:00:00.000Z');
    const latestStart = new Date('2027-01-11T09:00:00.000Z'); // only 10 days ahead

    await prisma.appointment.create({
      data: {
        user_id: userAId,
        series_id: seriesId,
        title: 'Never-Ending Weekly',
        start_time: latestStart,
        end_time: new Date(latestStart.getTime() + 60 * 60 * 1000),
        category: 'work',
        status: 'scheduled',
        recurrence_frequency: 'weekly',
        recurrence_interval: 1,
        recurrence_end_type: 'never',
      },
    });

    const addedFirst = await renewRollingRecurrences(baseNow);
    assert.ok(addedFirst >= 10, `Expected >=10 generated instances, got ${addedFirst}`);

    const totalAfterFirst = await prisma.appointment.count({ where: { series_id: seriesId } });
    assert.equal(totalAfterFirst, 1 + addedFirst);

    // Second run on the same day must not create duplicates
    const addedSecond = await renewRollingRecurrences(baseNow);
    assert.equal(addedSecond, 0);
  });
});
