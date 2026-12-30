import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { env } from '../../config/env.js';
import { requireAuth } from '../../common/authGuard.js';

const updateSettingsSchema = z.object({
  morning_summary_enabled: z.boolean().optional(),
  morning_summary_time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Invalid HH:mm time')
    .optional(),
  push_enabled: z.boolean().optional(),
  email_enabled: z.boolean().optional(),
});

const registerDeviceSchema = z.object({
  name: z.string().trim().min(1),
  platform: z.enum(['web', 'mobile']).default('web'),
  token_preview: z.string().trim().min(1),
  endpoint: z.string().optional(),
  p256dh: z.string().optional(),
  auth: z.string().optional(),
});

const uuidParamSchema = z.object({
  id: z.string().uuid(),
});

const listNotificationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export async function notificationRoutes(app: FastifyInstance): Promise<void> {
  app.get('/notifications', { preHandler: requireAuth }, async (request, reply) => {
    const parsed = listNotificationsQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ message: 'Invalid query parameters' });
    }

    const userId = request.authUser!.id;
    const [items, unread_count] = await Promise.all([
      prisma.inAppNotification.findMany({
        where: { user_id: userId },
        orderBy: { created_at: 'desc' },
        take: parsed.data.limit,
      }),
      prisma.inAppNotification.count({
        where: { user_id: userId, read: false },
      }),
    ]);

    return reply.code(200).send({ items, unread_count });
  });

  app.patch('/notifications/:id/read', { preHandler: requireAuth }, async (request, reply) => {
    const param = uuidParamSchema.safeParse(request.params);
    if (!param.success) {
      return reply.code(404).send({ message: 'Notification not found' });
    }

    const existing = await prisma.inAppNotification.findFirst({
      where: { id: param.data.id, user_id: request.authUser!.id },
    });
    if (!existing) {
      return reply.code(404).send({ message: 'Notification not found' });
    }

    const updated = await prisma.inAppNotification.update({
      where: { id: existing.id },
      data: { read: true },
    });

    return reply.code(200).send(updated);
  });

  app.post('/notifications/read-all', { preHandler: requireAuth }, async (request, reply) => {
    const result = await prisma.inAppNotification.updateMany({
      where: { user_id: request.authUser!.id, read: false },
      data: { read: true },
    });

    return reply.code(200).send({ updated_count: result.count });
  });

  app.get('/notifications/settings', { preHandler: requireAuth }, async (request, reply) => {
    const userId = request.authUser!.id;
    let setting = await prisma.notificationSetting.findUnique({
      where: { user_id: userId },
    });

    if (!setting) {
      setting = await prisma.notificationSetting.create({
        data: {
          user_id: userId,
          morning_summary_enabled: true,
          morning_summary_time: '07:00',
          push_enabled: true,
          email_enabled: true,
        },
      });
    }

    return reply.code(200).send(setting);
  });

  app.put('/notifications/settings', { preHandler: requireAuth }, async (request, reply) => {
    const parsed = updateSettingsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ message: 'Invalid notification settings payload', issues: parsed.error.issues });
    }

    const userId = request.authUser!.id;
    const data = parsed.data;

    const updated = await prisma.notificationSetting.upsert({
      where: { user_id: userId },
      update: {
        ...(data.morning_summary_enabled !== undefined
          ? { morning_summary_enabled: data.morning_summary_enabled }
          : {}),
        ...(data.morning_summary_time !== undefined
          ? { morning_summary_time: data.morning_summary_time }
          : {}),
        ...(data.push_enabled !== undefined ? { push_enabled: data.push_enabled } : {}),
        ...(data.email_enabled !== undefined ? { email_enabled: data.email_enabled } : {}),
      },
      create: {
        user_id: userId,
        morning_summary_enabled: data.morning_summary_enabled ?? true,
        morning_summary_time: data.morning_summary_time ?? '07:00',
        push_enabled: data.push_enabled ?? true,
        email_enabled: data.email_enabled ?? true,
      },
    });

    return reply.code(200).send(updated);
  });

  app.get('/notifications/vapid-public-key', async (_request, reply) => {
    if (!env.VAPID_PUBLIC_KEY) {
      return reply.code(503).send({ message: 'Web Push VAPID public key is not configured' });
    }
    return reply.code(200).send({ public_key: env.VAPID_PUBLIC_KEY });
  });

  app.get('/devices', { preHandler: requireAuth }, async (request, reply) => {
    const devices = await prisma.registeredDevice.findMany({
      where: { user_id: request.authUser!.id },
      orderBy: { registered_at: 'desc' },
    });

    return reply.code(200).send(devices);
  });

  app.post('/devices/register', { preHandler: requireAuth }, async (request, reply) => {
    const parsed = registerDeviceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ message: 'Invalid device registration payload', issues: parsed.error.issues });
    }

    const device = await prisma.registeredDevice.create({
      data: {
        user_id: request.authUser!.id,
        name: parsed.data.name,
        platform: parsed.data.platform,
        token_preview: parsed.data.token_preview,
        endpoint: parsed.data.endpoint,
        p256dh: parsed.data.p256dh,
        auth: parsed.data.auth,
      },
    });

    return reply.code(201).send(device);
  });

  app.delete('/devices/:id', { preHandler: requireAuth }, async (request, reply) => {
    const param = uuidParamSchema.safeParse(request.params);
    if (!param.success) {
      return reply.code(404).send({ message: 'Device not found' });
    }

    const existing = await prisma.registeredDevice.findFirst({
      where: { id: param.data.id, user_id: request.authUser!.id },
    });
    if (!existing) {
      return reply.code(404).send({ message: 'Device not found' });
    }

    await prisma.registeredDevice.delete({ where: { id: existing.id } });
    return reply.code(204).send();
  });
}
