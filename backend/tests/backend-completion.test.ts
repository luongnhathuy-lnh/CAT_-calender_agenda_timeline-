import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { validateEnv } from '../src/config/env.js';
import {
  buildMorningDigestEmail,
  buildPasswordResetEmail,
  buildReminderEmail,
} from '../src/modules/scheduler/emailTemplates.js';

const TEST_PREFIX = `t65-bc-${Date.now()}`;

describe('Backend Completion (BC-01 → BC-04)', () => {
  let app: FastifyInstance;
  let tokenA: string;
  let tokenB: string;

  before(async () => {
    app = await buildApp();
    const resA = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      remoteAddress: '198.51.100.51',
      payload: {
        email: `${TEST_PREFIX}-a@cat.dev`,
        password: 'Password123!',
        full_name: 'BC User A',
        timezone: 'Asia/Ho_Chi_Minh',
      },
    });
    assert.equal(resA.statusCode, 201);
    tokenA = resA.json().access_token;

    const resB = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      remoteAddress: '198.51.100.52',
      payload: {
        email: `${TEST_PREFIX}-b@cat.dev`,
        password: 'Password123!',
        full_name: 'BC User B',
        timezone: 'Asia/Ho_Chi_Minh',
      },
    });
    assert.equal(resB.statusCode, 201);
    tokenB = resB.json().access_token;
  });

  after(async () => {
    await prisma.user.deleteMany({
      where: { email: { startsWith: TEST_PREFIX } },
    });
    await app.close();
    await prisma.$disconnect();
  });

  it('BC-01: Branded email templates escape HTML and include CAT deep links', () => {
    const reminder = buildReminderEmail({
      title: 'Meeting <script>alert(1)</script>',
      offsetMinutes: 15,
      location: 'Room "A"',
      appointmentId: '1234',
      appUrl: 'https://cat.example.com',
    });
    assert.ok(reminder.subject.includes('[CAT]'));
    assert.ok(reminder.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
    assert.ok(!reminder.html.includes('<script>'));
    assert.ok(reminder.html.includes('https://cat.example.com/appointments/1234'));

    const digest = buildMorningDigestEmail({
      localDate: '2026-12-31',
      titles: ['Standup', 'Demo <b>Team</b>'],
      appUrl: 'https://cat.example.com',
    });
    assert.ok(digest.html.includes('&lt;b&gt;Team&lt;/b&gt;'));
    assert.ok(digest.text.includes('Standup'));

    const reset = buildPasswordResetEmail({
      token: 'abc-reset-token',
      appUrl: 'https://cat.example.com',
    });
    assert.ok(reset.html.includes('abc-reset-token'));
    assert.ok(reset.html.includes('https://cat.example.com/login'));
  });

  it('BC-02: GET /api/notifications/vapid-public-key returns key & DELETE /api/devices/:id enforces ownership', async () => {
    const vapidRes = await app.inject({
      method: 'GET',
      url: '/api/notifications/vapid-public-key',
    });
    assert.ok([200, 503].includes(vapidRes.statusCode));
    if (vapidRes.statusCode === 200) {
      assert.ok(vapidRes.json().public_key);
    }

    const regRes = await app.inject({
      method: 'POST',
      url: '/api/devices/register',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        name: 'Device To Delete',
        platform: 'web',
        token_preview: 'fcm/web:del-1',
      },
    });
    assert.equal(regRes.statusCode, 201);
    const deviceId = regRes.json().id as string;

    // User B cannot delete User A's device
    const delBRes = await app.inject({
      method: 'DELETE',
      url: `/api/devices/${deviceId}`,
      headers: { authorization: `Bearer ${tokenB}` },
    });
    assert.equal(delBRes.statusCode, 404);

    // User A can delete their own device
    const delARes = await app.inject({
      method: 'DELETE',
      url: `/api/devices/${deviceId}`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    assert.equal(delARes.statusCode, 204);
  });

  it('BC-03: PUT & DELETE /api/appointments/:id?scope=series updates and soft-deletes future occurrences in series', async () => {
    const start = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/appointments',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        title: 'Series Original',
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        category: 'work',
        recurrence: { frequency: 'daily', interval: 1, end_type: 'after_count', count: 3 },
        reminder_offsets: [60],
        reminder_channel: 'both',
      },
    });
    assert.equal(createRes.statusCode, 201);
    const seriesId = createRes.json().series_id as string;
    const allItems = await prisma.appointment.findMany({
      where: { series_id: seriesId },
      orderBy: { start_time: 'asc' },
    });
    assert.equal(allItems.length, 3);

    // Update series from occurrence #2 onward -> #1 unchanged, #2 and #3 updated
    const second = allItems[1];
    const putSeriesRes = await app.inject({
      method: 'PUT',
      url: `/api/appointments/${second.id}?scope=series`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { title: 'Series Renamed' },
    });
    assert.equal(putSeriesRes.statusCode, 200);
    assert.equal(putSeriesRes.json().updated_count, 2);

    const afterPut = await prisma.appointment.findMany({
      where: { series_id: seriesId },
      orderBy: { start_time: 'asc' },
    });
    assert.equal(afterPut[0].title, 'Series Original');
    assert.equal(afterPut[1].title, 'Series Renamed');
    assert.equal(afterPut[2].title, 'Series Renamed');

    // Soft-delete series from occurrence #2 onward -> #1 stays scheduled, #2 & #3 cancelled
    const delSeriesRes = await app.inject({
      method: 'DELETE',
      url: `/api/appointments/${second.id}?scope=series`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    assert.equal(delSeriesRes.statusCode, 204);

    const afterDel = await prisma.appointment.findMany({
      where: { series_id: seriesId },
      orderBy: { start_time: 'asc' },
    });
    assert.equal(afterDel[0].status, 'scheduled');
    assert.equal(afterDel[1].status, 'cancelled');
    assert.equal(afterDel[2].status, 'cancelled');
  });

  it('BC-04: validateEnv fails fast in production when default JWT secrets are used', () => {
    assert.throws(() => {
      validateEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://u:p@host:5432/cat',
      });
    });

    assert.doesNotThrow(() => {
      validateEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://u:p@host:5432/cat',
        JWT_ACCESS_SECRET: 'super-strong-prod-access-secret-123456',
        JWT_REFRESH_SECRET: 'super-strong-prod-refresh-secret-654321',
      });
    });
  });
});
