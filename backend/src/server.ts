import nodemailer from 'nodemailer';
import { buildApp } from './app.js';
import { env } from './config/env.js';

async function sendPasswordResetEmail(email: string, token: string): Promise<void> {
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
      subject: '[CAT] Password Reset Token',
      text: `Your CAT password reset token is:\n\n${token}\n\nThis token expires in 1 hour.`,
    });
    return;
  }

  console.log(`\n[auth][dev] SMTP not configured — password reset token for ${email}:\n${token}\n`);
}

async function start() {
  const app = await buildApp({
    onPasswordResetToken: sendPasswordResetEmail,
  });

  try {
    await app.listen({ port: env.PORT, host: '0.0.0.0' });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

start();
