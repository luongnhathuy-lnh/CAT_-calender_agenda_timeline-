import Fastify, { FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { env } from './config/env.js';
import { prisma } from './db/prisma.js';
import { authRoutes } from './modules/auth/index.js';
import { appointmentRoutes } from './modules/appointments/index.js';
import { notificationRoutes } from './modules/notifications/index.js';

export interface AppDeps {
  onPasswordResetToken?: (email: string, token: string) => void | Promise<void>;
}

export async function buildApp(deps: AppDeps = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: env.NODE_ENV !== 'test',
  });

  await app.register(helmet);

  await app.register(cors, {
    origin: env.CORS_ORIGIN,
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  await app.register(rateLimit, {
    max: 100,
    timeWindow: '1 minute',
  });

  await app.register(cookie);

  app.get('/api/health', async (_request, reply) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return reply.code(200).send({ status: 'ok', service: 'cat-api', db: 'connected' });
    } catch {
      return reply.code(503).send({ status: 'error', service: 'cat-api', db: 'disconnected' });
    }
  });

  await app.register(authRoutes, { prefix: '/api', deps });
  await app.register(appointmentRoutes, { prefix: '/api' });
  await app.register(notificationRoutes, { prefix: '/api' });

  return app;
}
