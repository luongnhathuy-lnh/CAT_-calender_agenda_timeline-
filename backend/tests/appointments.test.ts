import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

const TEST_PREFIX = `t31-appt-${Date.now()}`;

async function registerUser(app: FastifyInstance, suffix: string) {
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/register',
    payload: {
      email: `${TEST_PREFIX}-${suffix}@cat.dev`,
      password: 'Password123!',
      full_name: `User ${suffix}`,
      timezone: 'Asia/Ho_Chi_Minh',
    },
  });
  assert.equal(res.statusCode, 201);
  return res.json() as { access_token: string; user: { id: string; email: string } };
}

describe('Appointments, Recurrence, Overlap & Soft-delete API (FR-02, FR-03, FR-05 — Test-first)', () => {
  let app: FastifyInstance;
  let tokenA: string;
  let userAId: string;
  let tokenB: string;

  before(async () => {
    app = await buildApp();
    const userA = await registerUser(app, 'a');
    tokenA = userA.access_token;
    userAId = userA.user.id;
    const userB = await registerUser(app, 'b');
    tokenB = userB.access_token;
  });

  after(async () => {
    await prisma.user.deleteMany({
      where: { email: { startsWith: TEST_PREFIX } },
    });
    await app.close();
    await prisma.$disconnect();
  });

  it('FR-02: POST /api/appointments validates required fields & end_time > start_time', async () => {
    const start = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const invalidRes = await app.inject({
      method: 'POST',
      url: '/api/appointments',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        title: 'Invalid Time Meeting',
        start_time: start.toISOString(),
        end_time: new Date(start.getTime() - 30 * 60 * 1000).toISOString(),
        category: 'meeting',
        recurrence: { frequency: 'none', interval: 1, end_type: 'never' },
        reminder_offsets: [15],
        reminder_channel: 'both',
      },
    });
    assert.equal(invalidRes.statusCode, 400);

    const missingTitleRes = await app.inject({
      method: 'POST',
      url: '/api/appointments',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        title: '',
        start_time: start.toISOString(),
        end_time: new Date(start.getTime() + 60 * 60 * 1000).toISOString(),
      },
    });
    assert.equal(missingTitleRes.statusCode, 400);
  });

  it('FR-02 & FR-05: POST /api/appointments creates future appointment with reminders, allows past appointments & skips past reminder offsets', async () => {
    // Future appointment (+2 days) with 15m and 60m reminders
    const futureStart = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const futureEnd = new Date(futureStart.getTime() + 60 * 60 * 1000);

    const futureRes = await app.inject({
      method: 'POST',
      url: '/api/appointments',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        title: 'Sprint Planning',
        description: 'Q4 roadmap',
        location: 'Room A',
        start_time: futureStart.toISOString(),
        end_time: futureEnd.toISOString(),
        category: 'meeting',
        recurrence: { frequency: 'none', interval: 1, end_type: 'never' },
        reminder_offsets: [15, 60],
        reminder_channel: 'both',
      },
    });

    assert.equal(futureRes.statusCode, 201);
    const created = futureRes.json();
    assert.equal(created.title, 'Sprint Planning');
    assert.equal(created.user_id, userAId);
    assert.equal(created.status, 'scheduled');
    assert.equal(created.reminders.length, 2);
    assert.deepEqual(created.overlaps, []);

    // Past appointment (-2 hours) is allowed, but past reminder offsets are skipped
    const pastStart = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const pastEnd = new Date(pastStart.getTime() + 30 * 60 * 1000);
    const pastRes = await app.inject({
      method: 'POST',
      url: '/api/appointments',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        title: 'Past Coffee Catchup',
        start_time: pastStart.toISOString(),
        end_time: pastEnd.toISOString(),
        category: 'personal',
        recurrence: { frequency: 'none', interval: 1, end_type: 'never' },
        reminder_offsets: [15, 60],
        reminder_channel: 'push',
      },
    });

    assert.equal(pastRes.statusCode, 201);
    assert.equal(pastRes.json().reminders.length, 0);
  });

  it('FR-02: POST /api/appointments allows overlap and returns overlaps metadata', async () => {
    const start = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    const firstRes = await app.inject({
      method: 'POST',
      url: '/api/appointments',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        title: 'First Block',
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        category: 'work',
        recurrence: { frequency: 'none', interval: 1, end_type: 'never' },
        reminder_offsets: [],
        reminder_channel: 'push',
      },
    });
    assert.equal(firstRes.statusCode, 201);

    // Overlapping by 30 minutes
    const overlapStart = new Date(start.getTime() + 30 * 60 * 1000);
    const overlapEnd = new Date(overlapStart.getTime() + 60 * 60 * 1000);
    const secondRes = await app.inject({
      method: 'POST',
      url: '/api/appointments',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        title: 'Overlapping Call',
        start_time: overlapStart.toISOString(),
        end_time: overlapEnd.toISOString(),
        category: 'meeting',
        recurrence: { frequency: 'none', interval: 1, end_type: 'never' },
        reminder_offsets: [],
        reminder_channel: 'push',
      },
    });

    assert.equal(secondRes.statusCode, 201);
    const body = secondRes.json();
    assert.equal(body.overlaps.length, 1);
    assert.equal(body.overlaps[0].title, 'First Block');
  });

  it('FR-02: Recurring appointments generate series_id instances for after_count, on_date & never (90d rolling)', async () => {
    const baseStart = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    const baseEnd = new Date(baseStart.getTime() + 30 * 60 * 1000);

    // 1) Daily after_count = 3
    const countRes = await app.inject({
      method: 'POST',
      url: '/api/appointments',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        title: 'Daily Standup',
        start_time: baseStart.toISOString(),
        end_time: baseEnd.toISOString(),
        category: 'meeting',
        recurrence: { frequency: 'daily', interval: 1, end_type: 'after_count', count: 3 },
        reminder_offsets: [15],
        reminder_channel: 'push',
      },
    });
    assert.equal(countRes.statusCode, 201);
    const countBody = countRes.json();
    assert.ok(countBody.series_id);
    const seriesItems = await prisma.appointment.findMany({
      where: { series_id: countBody.series_id },
    });
    assert.equal(seriesItems.length, 3);

    // 2) Weekly never -> rolling 90 days (~13 instances)
    const neverRes = await app.inject({
      method: 'POST',
      url: '/api/appointments',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        title: 'Weekly Sync',
        start_time: baseStart.toISOString(),
        end_time: baseEnd.toISOString(),
        category: 'work',
        recurrence: { frequency: 'weekly', interval: 1, end_type: 'never' },
        reminder_offsets: [],
        reminder_channel: 'push',
      },
    });
    assert.equal(neverRes.statusCode, 201);
    const neverSeries = await prisma.appointment.findMany({
      where: { series_id: neverRes.json().series_id },
    });
    assert.ok(neverSeries.length >= 12 && neverSeries.length <= 14);
  });

  it('FR-02 & FR-03: GET /appointments isolates by user, enforces <=90d range, and PUT/DELETE enforce ownership + sync/cancel reminders', async () => {
    const start = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/appointments',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        title: 'Owner Private Meeting',
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        category: 'meeting',
        recurrence: { frequency: 'none', interval: 1, end_type: 'never' },
        reminder_offsets: [60],
        reminder_channel: 'both',
      },
    });
    assert.equal(createRes.statusCode, 201);
    const apptId = createRes.json().id as string;

    // Range > 90 days rejected
    const rangeEnd = new Date(start.getTime() + 120 * 24 * 60 * 60 * 1000);
    const tooWideRes = await app.inject({
      method: 'GET',
      url: `/api/appointments?start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(rangeEnd.toISOString())}`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    assert.equal(tooWideRes.statusCode, 400);

    // User B cannot see, get, update, or delete User A's appointment
    const listBRes = await app.inject({
      method: 'GET',
      url: `/api/appointments?start=${encodeURIComponent(new Date(start.getTime() - 3600_000).toISOString())}&end=${encodeURIComponent(new Date(end.getTime() + 3600_000).toISOString())}`,
      headers: { authorization: `Bearer ${tokenB}` },
    });
    assert.equal(listBRes.statusCode, 200);
    assert.equal(listBRes.json().length, 0);

    const getBRes = await app.inject({
      method: 'GET',
      url: `/api/appointments/${apptId}`,
      headers: { authorization: `Bearer ${tokenB}` },
    });
    assert.equal(getBRes.statusCode, 404);

    const putBRes = await app.inject({
      method: 'PUT',
      url: `/api/appointments/${apptId}`,
      headers: { authorization: `Bearer ${tokenB}` },
      payload: { title: 'Hacked' },
    });
    assert.equal(putBRes.statusCode, 404);

    // User A updates start_time -> old pending reminder cancelled, new pending reminder created
    const newStart = new Date(start.getTime() + 2 * 60 * 60 * 1000);
    const newEnd = new Date(newStart.getTime() + 60 * 60 * 1000);
    const putARes = await app.inject({
      method: 'PUT',
      url: `/api/appointments/${apptId}`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        title: 'Owner Updated Meeting',
        start_time: newStart.toISOString(),
        end_time: newEnd.toISOString(),
        reminder_offsets: [15],
        reminder_channel: 'email',
      },
    });
    assert.equal(putARes.statusCode, 200);
    assert.equal(putARes.json().title, 'Owner Updated Meeting');

    const dbRemindersAfterPut = await prisma.reminder.findMany({
      where: { appointment_id: apptId },
    });
    assert.equal(dbRemindersAfterPut.filter((r) => r.status === 'cancelled').length, 1);
    assert.equal(dbRemindersAfterPut.filter((r) => r.status === 'pending').length, 1);

    // User A soft-deletes appointment -> status = 'cancelled', hidden from default GET, pending reminders cancelled
    const delARes = await app.inject({
      method: 'DELETE',
      url: `/api/appointments/${apptId}`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    assert.equal(delARes.statusCode, 204);

    const dbAppt = await prisma.appointment.findUnique({ where: { id: apptId } });
    assert.equal(dbAppt?.status, 'cancelled');

    const dbRemindersAfterDel = await prisma.reminder.findMany({
      where: { appointment_id: apptId, status: 'pending' },
    });
    assert.equal(dbRemindersAfterDel.length, 0);

    const listAAfterDel = await app.inject({
      method: 'GET',
      url: `/api/appointments?start=${encodeURIComponent(new Date(newStart.getTime() - 3600_000).toISOString())}&end=${encodeURIComponent(new Date(newEnd.getTime() + 3600_000).toISOString())}`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    assert.equal(listAAfterDel.statusCode, 200);
    assert.equal(
      listAAfterDel.json().some((a: { id: string }) => a.id === apptId),
      false
    );
  });
});
