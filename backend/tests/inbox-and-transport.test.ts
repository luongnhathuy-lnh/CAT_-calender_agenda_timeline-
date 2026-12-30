import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import {
  NotificationTransport,
  processDueReminders,
  processMorningDigests,
} from '../src/modules/scheduler/index.js';
import { createRealTransport } from '../src/modules/scheduler/transport.js';

const TEST_PREFIX = `t64-inbox-${Date.now()}`;

describe('Real Transport & In-App Notification Inbox (HB-04, HB-05 — Test-first)', () => {
  let app: FastifyInstance;
  let token: string;
  let userId: string;

  before(async () => {
    app = await buildApp();
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        email: `${TEST_PREFIX}@cat.dev`,
        password: 'Password123!',
        full_name: 'Inbox Tester',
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

  it('HB-04: Web Push transport auto-deletes registered_devices when push service returns 410 Gone', async () => {
    const expiredDevice = await prisma.registeredDevice.create({
      data: {
        user_id: userId,
        name: 'Expired Chrome',
        platform: 'web',
        endpoint: 'https://push.example.com/expired',
        p256dh: 'p256dh-key',
        auth: 'auth-key',
        token_preview: 'fcm/web:expired',
      },
    });

    const activeDevice = await prisma.registeredDevice.create({
      data: {
        user_id: userId,
        name: 'Active Chrome',
        platform: 'web',
        endpoint: 'https://push.example.com/active',
        p256dh: 'p256dh-key-2',
        auth: 'auth-key-2',
        token_preview: 'fcm/web:active',
      },
    });

    const transport = createRealTransport({
      sendPushNotification: async (sub) => {
        if (sub.endpoint === expiredDevice.endpoint) {
          const err = new Error('Gone') as Error & { statusCode?: number };
          err.statusCode = 410;
          throw err;
        }
      },
    });

    await transport.sendPush({
      userId,
      title: 'Test Push',
      body: 'Checking 410 cleanup',
    });

    const goneRow = await prisma.registeredDevice.findUnique({ where: { id: expiredDevice.id } });
    const keptRow = await prisma.registeredDevice.findUnique({ where: { id: activeDevice.id } });
    assert.equal(goneRow, null, 'Expired device (410) must be deleted');
    assert.ok(keptRow, 'Active device must remain');
  });

  it('HB-05: Worker writes in_app_notifications and API lists / marks read / marks all read', async () => {
    const mockTransport: NotificationTransport = {
      async sendPush() {},
      async sendEmail() {},
    };

    const appt = await prisma.appointment.create({
      data: {
        user_id: userId,
        title: 'Inbox Sync Meeting',
        start_time: new Date('2026-12-29T09:00:00+07:00'),
        end_time: new Date('2026-12-29T10:00:00+07:00'),
        category: 'meeting',
        status: 'scheduled',
        reminders: {
          create: {
            offset_minutes: 60,
            remind_at: new Date('2026-12-29T08:00:00+07:00'),
            channel: 'push',
            status: 'pending',
          },
        },
      },
    });

    // Trigger reminder + morning digest for this user
    await processDueReminders(mockTransport, new Date('2026-12-29T08:05:00+07:00'));
    await processMorningDigests(mockTransport, new Date('2026-12-29T00:00:00.000Z')); // 07:00 +07:00

    const listRes = await app.inject({
      method: 'GET',
      url: '/api/notifications?limit=20',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(listRes.statusCode, 200);
    const listBody = listRes.json();
    assert.equal(listBody.items.length, 2);
    assert.equal(listBody.unread_count, 2);
    assert.ok(listBody.items.some((n: { appointment_id?: string }) => n.appointment_id === appt.id));

    // Mark one as read
    const firstId = listBody.items[0].id as string;
    const readOneRes = await app.inject({
      method: 'PATCH',
      url: `/api/notifications/${firstId}/read`,
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(readOneRes.statusCode, 200);
    assert.equal(readOneRes.json().read, true);

    const afterOneRes = await app.inject({
      method: 'GET',
      url: '/api/notifications?limit=20',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(afterOneRes.json().unread_count, 1);

    // Mark all as read
    const readAllRes = await app.inject({
      method: 'POST',
      url: '/api/notifications/read-all',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(readAllRes.statusCode, 200);

    const afterAllRes = await app.inject({
      method: 'GET',
      url: '/api/notifications?limit=20',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(afterAllRes.json().unread_count, 0);
  });
});
