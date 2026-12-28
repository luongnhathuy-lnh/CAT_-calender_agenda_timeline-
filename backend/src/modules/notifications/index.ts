import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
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

export async function notificationRoutes(app: FastifyInstance): Promise<void> {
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
}
