import { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../db/prisma.js';
import { env } from '../../config/env.js';
import { requireAuth } from '../../common/authGuard.js';
import type { AppDeps } from '../../app.js';
import {
  generateOpaqueToken,
  hashPassword,
  hashToken,
  isValidIanaTimezone,
  serializeUser,
  signAccessToken,
  verifyPassword,
} from './auth.utils.js';

const REFRESH_COOKIE_NAME = 'refresh_token';
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

const registerSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(64),
  full_name: z.string().trim().min(1),
  timezone: z.string().trim().min(1).default('Asia/Ho_Chi_Minh'),
});

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

const resetPasswordSchema = z.object({
  token: z.string().min(1),
  new_password: z.string().min(8).max(64),
});

const updateProfileSchema = z.object({
  full_name: z.string().trim().min(1).optional(),
  timezone: z.string().trim().min(1).optional(),
});

function setRefreshCookie(reply: FastifyReply, rawToken: string) {
  reply.setCookie(REFRESH_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/api/auth',
    maxAge: Math.floor(REFRESH_TTL_MS / 1000),
  });
}

function clearRefreshCookie(reply: FastifyReply) {
  reply.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/api/auth',
  });
}

export async function authRoutes(
  app: FastifyInstance,
  opts: { deps?: AppDeps }
): Promise<void> {
  const deps = opts.deps;

  const authRateLimit = {
    config: {
      rateLimit: {
        max: 5,
        timeWindow: '1 minute',
      },
    },
  };

  app.post('/auth/register', authRateLimit, async (request, reply) => {
    const parsed = registerSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: 'Invalid registration data', issues: parsed.error.issues });
    }

    const { email, password, full_name, timezone } = parsed.data;
    if (!isValidIanaTimezone(timezone)) {
      return reply.code(400).send({ message: 'Invalid IANA timezone' });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return reply.code(409).send({ message: 'Email already registered' });
    }

    const password_hash = await hashPassword(password);
    const rawRefreshToken = generateOpaqueToken();
    const refreshHash = hashToken(rawRefreshToken);

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email,
          password_hash,
          full_name,
          timezone,
          notification_setting: {
            create: {
              morning_summary_enabled: true,
              morning_summary_time: '07:00',
              push_enabled: true,
              email_enabled: true,
            },
          },
        },
      });

      await tx.refreshToken.create({
        data: {
          user_id: created.id,
          token_hash: refreshHash,
          expires_at: new Date(Date.now() + REFRESH_TTL_MS),
        },
      });

      return created;
    });

    const access_token = signAccessToken({ sub: user.id, email: user.email });
    setRefreshCookie(reply, rawRefreshToken);

    return reply.code(201).send({
      access_token,
      user: serializeUser(user),
    });
  });

  app.post('/auth/login', authRateLimit, async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: 'Invalid login payload' });
    }

    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return reply.code(401).send({ message: 'Invalid email or password' });
    }

    const rawRefreshToken = generateOpaqueToken();
    await prisma.refreshToken.create({
      data: {
        user_id: user.id,
        token_hash: hashToken(rawRefreshToken),
        expires_at: new Date(Date.now() + REFRESH_TTL_MS),
      },
    });

    const access_token = signAccessToken({ sub: user.id, email: user.email });
    setRefreshCookie(reply, rawRefreshToken);

    return reply.code(200).send({
      access_token,
      user: serializeUser(user),
    });
  });

  app.post('/auth/refresh', async (request, reply) => {
    const rawRefreshToken = request.cookies?.[REFRESH_COOKIE_NAME];
    if (!rawRefreshToken) {
      return reply.code(401).send({ message: 'Missing refresh token' });
    }

    const tokenRecord = await prisma.refreshToken.findUnique({
      where: { token_hash: hashToken(rawRefreshToken) },
      include: { user: true },
    });

    if (!tokenRecord || tokenRecord.expires_at.getTime() <= Date.now()) {
      clearRefreshCookie(reply);
      return reply.code(401).send({ message: 'Invalid or expired refresh token' });
    }

    // Reuse detection: a previously revoked token was presented again
    if (tokenRecord.revoked_at !== null) {
      await prisma.refreshToken.updateMany({
        where: { user_id: tokenRecord.user_id, revoked_at: null },
        data: { revoked_at: new Date() },
      });
      clearRefreshCookie(reply);
      return reply.code(401).send({ message: 'Refresh token reuse detected' });
    }

    const nextRawRefreshToken = generateOpaqueToken();
    const now = new Date();

    await prisma.$transaction([
      prisma.refreshToken.update({
        where: { id: tokenRecord.id },
        data: { revoked_at: now },
      }),
      prisma.refreshToken.create({
        data: {
          user_id: tokenRecord.user_id,
          token_hash: hashToken(nextRawRefreshToken),
          expires_at: new Date(now.getTime() + REFRESH_TTL_MS),
        },
      }),
    ]);

    const access_token = signAccessToken({
      sub: tokenRecord.user.id,
      email: tokenRecord.user.email,
    });
    setRefreshCookie(reply, nextRawRefreshToken);

    return reply.code(200).send({ access_token });
  });

  app.post('/auth/logout', async (request, reply) => {
    const rawRefreshToken = request.cookies?.[REFRESH_COOKIE_NAME];
    if (rawRefreshToken) {
      await prisma.refreshToken.updateMany({
        where: {
          token_hash: hashToken(rawRefreshToken),
          revoked_at: null,
        },
        data: { revoked_at: new Date() },
      });
    }

    clearRefreshCookie(reply);
    return reply.code(204).send();
  });

  app.post('/auth/forgot-password', authRateLimit, async (request, reply) => {
    const parsed = forgotPasswordSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: 'Invalid email' });
    }

    const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
    if (user) {
      const rawToken = generateOpaqueToken();
      await prisma.passwordResetToken.create({
        data: {
          user_id: user.id,
          token_hash: hashToken(rawToken),
          expires_at: new Date(Date.now() + RESET_TTL_MS),
        },
      });
      await deps?.onPasswordResetToken?.(user.email, rawToken);
    }

    return reply.code(200).send({
      message: 'If the email is registered, password reset instructions have been sent.',
    });
  });

  app.post('/auth/reset-password', async (request, reply) => {
    const parsed = resetPasswordSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: 'Invalid reset payload' });
    }

    const { token, new_password } = parsed.data;
    const resetRecord = await prisma.passwordResetToken.findUnique({
      where: { token_hash: hashToken(token) },
    });

    if (
      !resetRecord ||
      resetRecord.used_at !== null ||
      resetRecord.expires_at.getTime() <= Date.now()
    ) {
      return reply.code(400).send({ message: 'Invalid or expired reset token' });
    }

    const password_hash = await hashPassword(new_password);
    const now = new Date();

    await prisma.$transaction([
      prisma.user.update({
        where: { id: resetRecord.user_id },
        data: { password_hash },
      }),
      prisma.passwordResetToken.update({
        where: { id: resetRecord.id },
        data: { used_at: now },
      }),
      prisma.refreshToken.updateMany({
        where: { user_id: resetRecord.user_id, revoked_at: null },
        data: { revoked_at: now },
      }),
    ]);

    return reply.code(200).send({ message: 'Password has been reset' });
  });

  app.get('/users/me', { preHandler: requireAuth }, async (request, reply) => {
    const user = await prisma.user.findUnique({
      where: { id: request.authUser!.id },
    });
    if (!user) {
      return reply.code(404).send({ message: 'User not found' });
    }
    return reply.code(200).send(serializeUser(user));
  });

  app.put('/users/me', { preHandler: requireAuth }, async (request, reply) => {
    const parsed = updateProfileSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: 'Invalid profile update payload' });
    }

    const { full_name, timezone } = parsed.data;
    if (timezone !== undefined && !isValidIanaTimezone(timezone)) {
      return reply.code(400).send({ message: 'Invalid IANA timezone' });
    }

    const updated = await prisma.user.update({
      where: { id: request.authUser!.id },
      data: {
        ...(full_name !== undefined ? { full_name } : {}),
        ...(timezone !== undefined ? { timezone } : {}),
      },
    });

    return reply.code(200).send(serializeUser(updated));
  });
}
