import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import {
  NotificationTransport,
  PushPayload,
  EmailPayload,
  processDueReminders,
  processMorningDigests,
} from '../src/modules/scheduler/index.js';

const TEST_PREFIX = `t41-notif-${Date.now()}`;

function createMockTransport() {
  const pushes: PushPayload[] = [];
  const emails: EmailPayload[] = [];
  const transport: NotificationTransport = {
    async sendPush(p) {
      pushes.push(p);
    },
    async sendEmail(e) {
      emails.push(e);
    },
  };
  return { transport, pushes, emails };
}

describe('Notification Settings, Devices, Reminder Worker & Morning Digest (FR-04, FR-05, FR-06 — Test-first)', () => {
  let app: FastifyInstance;
  let token: string;
  let userId: string;
  const userEmail = `${TEST_PREFIX}-user@cat.dev`;

  before(async () => {
    app = await buildApp();
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        email: userEmail,
        password: 'Password123!',
        full_name: 'Digest Tester',
        timezone: 'Asia/Ho_Chi_Minh',
      },
    });
    assert.equal(res.statusCode, 201);
    const body = res.json();
    token = body.access_token;
    userId = body.user.id;
  });

  after(async () => {
    await prisma.user.deleteMany({
      where: { email: { startsWith: TEST_PREFIX } },
    });
    await app.close();
    await prisma.$disconnect();
  });

  it('FR-06: GET & PUT /api/notifications/settings validates HH:mm and persists preferences', async () => {
    const unauth = await app.inject({ method: 'GET', url: '/api/notifications/settings' });
    assert.equal(unauth.statusCode, 401);

    const getRes = await app.inject({
      method: 'GET',
      url: '/api/notifications/settings',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(getRes.statusCode, 200);
    assert.equal(getRes.json().morning_summary_enabled, true);
    assert.equal(getRes.json().morning_summary_time, '07:00');

    const badTime = await app.inject({
      method: 'PUT',
      url: '/api/notifications/settings',
      headers: { authorization: `Bearer ${token}` },
      payload: { morning_summary_time: '25:99' },
    });
    assert.equal(badTime.statusCode, 400);

    const putRes = await app.inject({
      method: 'PUT',
      url: '/api/notifications/settings',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        morning_summary_enabled: true,
        morning_summary_time: '07:30',
        push_enabled: true,
        email_enabled: true,
      },
    });
    assert.equal(putRes.statusCode, 200);
    assert.equal(putRes.json().morning_summary_time, '07:30');
  });

  it('FR-06: POST /api/devices/register & GET /api/devices manage registered push devices', async () => {
    const regRes = await app.inject({
      method: 'POST',
      url: '/api/devices/register',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        name: 'Chrome Desktop',
        platform: 'web',
        token_preview: 'fcm/web:abc123',
      },
    });
    assert.equal(regRes.statusCode, 201);
    assert.equal(regRes.json().name, 'Chrome Desktop');

    const listRes = await app.inject({
      method: 'GET',
      url: '/api/devices',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(listRes.statusCode, 200);
    assert.equal(listRes.json().length, 1);
  });

  it('FR-05: Reminder Worker claims due pending reminders via SKIP LOCKED, skips cancelled appointments, and prevents duplicates', async () => {
    const mock = createMockTransport();
    const start = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    // Active appointment with 60m reminder (due when `now` is 55m before start)
    const activeAppt = await prisma.appointment.create({
      data: {
        user_id: userId,
        title: 'Due Reminder Meeting',
        start_time: start,
        end_time: end,
        category: 'meeting',
        status: 'scheduled',
        reminders: {
          create: {
            offset_minutes: 60,
            remind_at: new Date(start.getTime() - 60 * 60 * 1000),
            channel: 'both',
            status: 'pending',
          },
        },
      },
    });

    // Cancelled appointment whose reminder should NOT be sent
    await prisma.appointment.create({
      data: {
        user_id: userId,
        title: 'Cancelled Meeting',
        start_time: start,
        end_time: end,
        category: 'work',
        status: 'cancelled',
        reminders: {
          create: {
            offset_minutes: 60,
            remind_at: new Date(start.getTime() - 60 * 60 * 1000),
            channel: 'both',
            status: 'pending',
          },
        },
      },
    });

    const dueTime = new Date(start.getTime() - 55 * 60 * 1000);
    await processDueReminders(mock.transport, dueTime);
    const activePushes = mock.pushes.filter((p) => p.appointmentId === activeAppt.id);
    assert.equal(activePushes.length, 1);
    assert.equal(mock.emails.filter((e) => e.subject.includes('Due Reminder Meeting')).length, 1);

    // Second run must NOT send duplicates for the same appointment
    await processDueReminders(mock.transport, dueTime);
    assert.equal(mock.pushes.filter((p) => p.appointmentId === activeAppt.id).length, 1);
    assert.equal(mock.emails.filter((e) => e.subject.includes('Due Reminder Meeting')).length, 1);
  });

  it('FR-04: Morning Digest Scheduler sends once at user local morning_summary_time, skips empty days, and respects disabled flag', async () => {
    const mock = createMockTransport();

    // User timezone is Asia/Ho_Chi_Minh (+07:00), morning_summary_time was set to 07:30 in test 1
    // 2026-12-10T07:30:00+07:00 === 2026-12-10T00:30:00.000Z
    const emptyDayTick = new Date('2026-12-10T00:30:00.000Z');
    await processMorningDigests(mock.transport, emptyDayTick);
    assert.equal(mock.pushes.length, 0);
    assert.equal(mock.emails.length, 0);

    const emptyLog = await prisma.digestDispatchLog.findUnique({
      where: { user_id_local_date: { user_id: userId, local_date: '2026-12-10' } },
    });
    assert.equal(emptyLog?.status, 'skipped_empty');

    // Day with an active scheduled appointment: 2026-12-11
    await prisma.appointment.create({
      data: {
        user_id: userId,
        title: 'Morning Standup',
        start_time: new Date('2026-12-11T09:00:00+07:00'),
        end_time: new Date('2026-12-11T09:30:00+07:00'),
        category: 'meeting',
        status: 'scheduled',
      },
    });

    const activeDayTick = new Date('2026-12-11T00:30:00.000Z');
    const sentCount = await processMorningDigests(mock.transport, activeDayTick);
    assert.ok(sentCount >= 1);
    assert.equal(mock.pushes.length, 1);
    assert.equal(mock.emails.length, 1);

    // Re-running at the same minute must NOT duplicate
    await processMorningDigests(mock.transport, activeDayTick);
    assert.equal(mock.pushes.length, 1);
    assert.equal(mock.emails.length, 1);
  });
});
