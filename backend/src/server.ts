import nodemailer from 'nodemailer';
import { buildApp } from './app.js';
import { appBaseUrl, env } from './config/env.js';
import { prisma } from './db/prisma.js';
import { buildPasswordResetEmail } from './modules/scheduler/emailTemplates.js';

async function sendPasswordResetEmail(email: string, token: string): Promise<void> {
  const rendered = buildPasswordResetEmail({ token, appUrl: appBaseUrl });

  if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS) {
    const transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: env.SMTP_FROM,
      to: email,
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html,
    });
    return;
  }

  console.log(`\n[auth][dev] SMTP not configured — password reset token for ${email}:\n${token}\n`);
}

async function start() {
  const app = await buildApp({
    onPasswordResetToken: sendPasswordResetEmail,
  });

  const shutdown = async (signal: string) => {
    app.log.info(`Received ${signal}, shutting down gracefully...`);
    try {
      await app.close();
      await prisma.$disconnect();
      process.exit(0);
    } catch (err) {
      app.log.error(err);
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  try {
    await app.listen({ port: env.PORT, host: '0.0.0.0' });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

start();
