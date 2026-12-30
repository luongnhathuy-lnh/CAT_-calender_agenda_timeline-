import crypto from 'node:crypto';
import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { requireAuth } from '../../common/authGuard.js';
import { generateOccurrences } from './recurrence.js';
import { buildFutureReminders, serializeAppointment } from './appointments.utils.js';

const MAX_LIST_RANGE_MS = 90 * 24 * 60 * 60 * 1000;

const categoryEnum = z.enum(['meeting', 'work', 'personal', 'health', 'other']);
const statusEnum = z.enum(['scheduled', 'completed', 'cancelled']);
const channelEnum = z.enum(['push', 'email', 'both']);
const offsetEnum = z.union([z.literal(15), z.literal(60), z.literal(1440)]);

const recurrenceSchema = z.object({
  frequency: z.enum(['none', 'daily', 'weekly', 'monthly']).default('none'),
  interval: z.number().int().min(1).max(30).default(1),
  end_type: z.enum(['never', 'after_count', 'on_date']).default('never'),
  count: z.number().int().min(1).max(365).optional(),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

const createAppointmentSchema = z
  .object({
    title: z.string().trim().min(1),
    description: z.string().default(''),
    location: z.string().default(''),
    start_time: z.string().datetime({ offset: true }),
    end_time: z.string().datetime({ offset: true }),
    category: categoryEnum.default('other'),
    status: statusEnum.default('scheduled'),
    recurrence: recurrenceSchema.default({
      frequency: 'none',
      interval: 1,
      end_type: 'never',
    }),
    reminder_offsets: z.array(offsetEnum).default([]),
    reminder_channel: channelEnum.default('both'),
  })
  .refine((d) => new Date(d.end_time).getTime() > new Date(d.start_time).getTime(), {
    message: 'end_time must be after start_time',
    path: ['end_time'],
  });

const updateAppointmentSchema = z.object({
  title: z.string().trim().min(1).optional(),
  description: z.string().optional(),
  location: z.string().optional(),
  start_time: z.string().datetime({ offset: true }).optional(),
  end_time: z.string().datetime({ offset: true }).optional(),
  category: categoryEnum.optional(),
  status: statusEnum.optional(),
  reminder_offsets: z.array(offsetEnum).optional(),
  reminder_channel: channelEnum.optional(),
});

const listQuerySchema = z.object({
  start: z.string().datetime({ offset: true }).optional(),
  end: z.string().datetime({ offset: true }).optional(),
  include_cancelled: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

const uuidParamSchema = z.object({
  id: z.string().uuid(),
});

const scopeQuerySchema = z.object({
  scope: z.enum(['single', 'series']).default('single'),
});

export async function appointmentRoutes(app: FastifyInstance): Promise<void> {
  app.get('/appointments', { preHandler: requireAuth }, async (request, reply) => {
    const parsed = listQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ message: 'Invalid query parameters' });
    }

    const { start, end, include_cancelled } = parsed.data;
    const startDate = start ? new Date(start) : undefined;
    const endDate = end ? new Date(end) : undefined;

    if (startDate && endDate) {
      const diff = endDate.getTime() - startDate.getTime();
      if (diff < 0 || diff > MAX_LIST_RANGE_MS) {
        return reply
          .code(400)
          .send({ message: 'Date range must be between 0 and 90 days' });
      }
    }

    const rows = await prisma.appointment.findMany({
      where: {
        user_id: request.authUser!.id,
        ...(include_cancelled ? {} : { status: { not: 'cancelled' } }),
        ...(startDate && endDate
          ? {
              start_time: { lte: endDate },
              end_time: { gte: startDate },
            }
          : {}),
      },
      include: {
        reminders: {
          where: { status: { not: 'cancelled' } },
          orderBy: { offset_minutes: 'asc' },
        },
      },
      orderBy: { start_time: 'asc' },
    });

    return reply.code(200).send(rows.map(serializeAppointment));
  });

  app.get('/appointments/:id', { preHandler: requireAuth }, async (request, reply) => {
    const param = uuidParamSchema.safeParse(request.params);
    if (!param.success) {
      return reply.code(404).send({ message: 'Appointment not found' });
    }

    const appt = await prisma.appointment.findFirst({
      where: { id: param.data.id, user_id: request.authUser!.id },
      include: {
        reminders: {
          where: { status: { not: 'cancelled' } },
          orderBy: { offset_minutes: 'asc' },
        },
      },
    });

    if (!appt) {
      return reply.code(404).send({ message: 'Appointment not found' });
    }

    return reply.code(200).send(serializeAppointment(appt));
  });

  app.post('/appointments', { preHandler: requireAuth }, async (request, reply) => {
    const parsed = createAppointmentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ message: 'Invalid appointment payload', issues: parsed.error.issues });
    }

    const data = parsed.data;
    const userId = request.authUser!.id;
    const startDate = new Date(data.start_time);
    const endDate = new Date(data.end_time);
    const now = new Date();

    const slots = generateOccurrences(startDate, endDate, data.recurrence);
    const seriesId = data.recurrence.frequency !== 'none' ? crypto.randomUUID() : null;

    // Check overlapping scheduled appointments for the first occurrence
    const overlaps = await prisma.appointment.findMany({
      where: {
        user_id: userId,
        status: 'scheduled',
        start_time: { lt: slots[0].end_time },
        end_time: { gt: slots[0].start_time },
      },
      orderBy: { start_time: 'asc' },
    });

    const createdList = await prisma.$transaction(async (tx) => {
      const results = [];
      for (const slot of slots) {
        const remindersData =
          data.status === 'scheduled'
            ? buildFutureReminders(slot.start_time, data.reminder_offsets, data.reminder_channel, now)
            : [];

        const created = await tx.appointment.create({
          data: {
            user_id: userId,
            series_id: seriesId,
            title: data.title,
            description: data.description,
            location: data.location,
            start_time: slot.start_time,
            end_time: slot.end_time,
            category: data.category,
            status: data.status,
            recurrence_frequency: data.recurrence.frequency,
            recurrence_interval: data.recurrence.interval,
            recurrence_end_type: data.recurrence.end_type,
            recurrence_count:
              data.recurrence.end_type === 'after_count' ? data.recurrence.count ?? null : null,
            recurrence_end_date:
              data.recurrence.end_type === 'on_date' ? data.recurrence.end_date ?? null : null,
            reminders: remindersData.length > 0 ? { create: remindersData } : undefined,
          },
          include: {
            reminders: {
              orderBy: { offset_minutes: 'asc' },
            },
          },
        });
        results.push(created);
      }
      return results;
    });

    return reply.code(201).send({
      ...serializeAppointment(createdList[0]),
      overlaps: overlaps.map((o) => serializeAppointment(o)),
      created_count: createdList.length,
    });
  });

  app.put('/appointments/:id', { preHandler: requireAuth }, async (request, reply) => {
    const param = uuidParamSchema.safeParse(request.params);
    if (!param.success) {
      return reply.code(404).send({ message: 'Appointment not found' });
    }

    const parsed = updateAppointmentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ message: 'Invalid update payload', issues: parsed.error.issues });
    }

    const scopeParsed = scopeQuerySchema.safeParse(request.query);
    const scope = scopeParsed.success ? scopeParsed.data.scope : 'single';

    const userId = request.authUser!.id;
    const existing = await prisma.appointment.findFirst({
      where: { id: param.data.id, user_id: userId },
      include: { reminders: true },
    });

    if (!existing) {
      return reply.code(404).send({ message: 'Appointment not found' });
    }

    const input = parsed.data;
    const nextStart = input.start_time ? new Date(input.start_time) : existing.start_time;
    const nextEnd = input.end_time ? new Date(input.end_time) : existing.end_time;

    if (nextEnd.getTime() <= nextStart.getTime()) {
      return reply.code(400).send({ message: 'end_time must be after start_time' });
    }

    const startDeltaMs = nextStart.getTime() - existing.start_time.getTime();
    const durationMs = nextEnd.getTime() - nextStart.getTime();
    const nextStatus = input.status ?? existing.status;
    const shouldResyncReminders =
      input.start_time !== undefined ||
      input.reminder_offsets !== undefined ||
      input.reminder_channel !== undefined ||
      input.status !== undefined;

    const existingOffsets = existing.reminders
      .filter((r) => r.status !== 'cancelled')
      .map((r) => r.offset_minutes);
    const nextOffsets = input.reminder_offsets ?? existingOffsets;
    const nextChannel =
      input.reminder_channel ?? existing.reminders[0]?.channel ?? 'both';

    if (scope === 'series' && existing.series_id) {
      const seriesTargets = await prisma.appointment.findMany({
        where: {
          user_id: userId,
          series_id: existing.series_id,
          status: 'scheduled',
          start_time: { gte: existing.start_time },
        },
        orderBy: { start_time: 'asc' },
      });

      const updatedSeries = await prisma.$transaction(async (tx) => {
        const updatedIds: string[] = [];
        let primaryUpdated = null;

        for (const item of seriesTargets) {
          const itemNextStart =
            input.start_time !== undefined
              ? new Date(item.start_time.getTime() + startDeltaMs)
              : item.start_time;
          const itemNextEnd =
            input.start_time !== undefined || input.end_time !== undefined
              ? new Date(itemNextStart.getTime() + durationMs)
              : item.end_time;

          if (shouldResyncReminders) {
            await tx.reminder.updateMany({
              where: { appointment_id: item.id, status: 'pending' },
              data: { status: 'cancelled' },
            });

            if (nextStatus === 'scheduled' && nextOffsets.length > 0) {
              const newReminders = buildFutureReminders(itemNextStart, nextOffsets, nextChannel);
              if (newReminders.length > 0) {
                await tx.reminder.createMany({
                  data: newReminders.map((r) => ({ ...r, appointment_id: item.id })),
                });
              }
            }
          }

          const row = await tx.appointment.update({
            where: { id: item.id },
            data: {
              ...(input.title !== undefined ? { title: input.title } : {}),
              ...(input.description !== undefined ? { description: input.description } : {}),
              ...(input.location !== undefined ? { location: input.location } : {}),
              ...(input.start_time !== undefined ? { start_time: itemNextStart } : {}),
              ...(input.start_time !== undefined || input.end_time !== undefined
                ? { end_time: itemNextEnd }
                : {}),
              ...(input.category !== undefined ? { category: input.category } : {}),
              ...(input.status !== undefined ? { status: nextStatus } : {}),
            },
            include: {
              reminders: {
                where: { status: { not: 'cancelled' } },
                orderBy: { offset_minutes: 'asc' },
              },
            },
          });

          updatedIds.push(row.id);
          if (row.id === existing.id) {
            primaryUpdated = row;
          }
        }

        return { primaryUpdated, updatedCount: updatedIds.length };
      });

      const responseRow = updatedSeries.primaryUpdated;
      return reply.code(200).send({
        ...(responseRow ? serializeAppointment(responseRow) : serializeAppointment(existing)),
        updated_count: updatedSeries.updatedCount,
        overlaps: [],
      });
    }

    const overlaps = await prisma.appointment.findMany({
      where: {
        user_id: userId,
        id: { not: existing.id },
        status: 'scheduled',
        start_time: { lt: nextEnd },
        end_time: { gt: nextStart },
      },
    });

    const updated = await prisma.$transaction(async (tx) => {
      if (shouldResyncReminders) {
        await tx.reminder.updateMany({
          where: { appointment_id: existing.id, status: 'pending' },
          data: { status: 'cancelled' },
        });

        if (nextStatus === 'scheduled' && nextOffsets.length > 0) {
          const newReminders = buildFutureReminders(nextStart, nextOffsets, nextChannel);
          if (newReminders.length > 0) {
            await tx.reminder.createMany({
              data: newReminders.map((r) => ({
                ...r,
                appointment_id: existing.id,
              })),
            });
          }
        }
      }

      return tx.appointment.update({
        where: { id: existing.id },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.location !== undefined ? { location: input.location } : {}),
          ...(input.start_time !== undefined ? { start_time: nextStart } : {}),
          ...(input.end_time !== undefined ? { end_time: nextEnd } : {}),
          ...(input.category !== undefined ? { category: input.category } : {}),
          ...(input.status !== undefined ? { status: nextStatus } : {}),
        },
        include: {
          reminders: {
            where: { status: { not: 'cancelled' } },
            orderBy: { offset_minutes: 'asc' },
          },
        },
      });
    });

    return reply.code(200).send({
      ...serializeAppointment(updated),
      overlaps: overlaps.map((o) => serializeAppointment(o)),
    });
  });

  app.delete('/appointments/:id', { preHandler: requireAuth }, async (request, reply) => {
    const param = uuidParamSchema.safeParse(request.params);
    if (!param.success) {
      return reply.code(404).send({ message: 'Appointment not found' });
    }

    const scopeParsed = scopeQuerySchema.safeParse(request.query);
    const scope = scopeParsed.success ? scopeParsed.data.scope : 'single';

    const existing = await prisma.appointment.findFirst({
      where: { id: param.data.id, user_id: request.authUser!.id },
    });

    if (!existing) {
      return reply.code(404).send({ message: 'Appointment not found' });
    }

    if (scope === 'series' && existing.series_id) {
      await prisma.$transaction(async (tx) => {
        const targets = await tx.appointment.findMany({
          where: {
            user_id: request.authUser!.id,
            series_id: existing.series_id,
            status: 'scheduled',
            start_time: { gte: existing.start_time },
          },
          select: { id: true },
        });
        const targetIds = targets.map((t) => t.id);
        if (targetIds.length === 0) return;

        await tx.appointment.updateMany({
          where: { id: { in: targetIds } },
          data: { status: 'cancelled' },
        });
        await tx.reminder.updateMany({
          where: { appointment_id: { in: targetIds }, status: 'pending' },
          data: { status: 'cancelled' },
        });
      });

      return reply.code(204).send();
    }

    await prisma.$transaction([
      prisma.appointment.update({
        where: { id: existing.id },
        data: { status: 'cancelled' },
      }),
      prisma.reminder.updateMany({
        where: { appointment_id: existing.id, status: 'pending' },
        data: { status: 'cancelled' },
      }),
    ]);

    return reply.code(204).send();
  });
}
