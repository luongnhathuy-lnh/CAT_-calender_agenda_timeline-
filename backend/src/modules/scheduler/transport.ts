import nodemailer from 'nodemailer';
import * as webpush from 'web-push';
import { prisma } from '../../db/prisma.js';
import { env } from '../../config/env.js';
import type { EmailPayload, NotificationTransport, PushPayload } from './index.js';

export interface PushSubscriptionInput {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface RealTransportDeps {
  sendPushNotification?: (sub: PushSubscriptionInput, payload: string) => Promise<unknown>;
  sendMail?: (mail: { from: string; to: string; subject: string; text: string; html: string }) => Promise<unknown>;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function createRealTransport(deps: RealTransportDeps = {}): NotificationTransport {
  const hasVapid = Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);
  if (hasVapid && !deps.sendPushNotification) {
    webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY!, env.VAPID_PRIVATE_KEY!);
  }

  const smtpConfigured = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
  const transporter =
    smtpConfigured && !deps.sendMail
      ? nodemailer.createTransport({
          host: env.SMTP_HOST,
          port: env.SMTP_PORT,
          secure: env.SMTP_PORT === 465,
          auth: {
            user: env.SMTP_USER,
            pass: env.SMTP_PASS,
          },
        })
      : null;

  return {
    async sendPush(payload: PushPayload): Promise<void> {
      const devices = await prisma.registeredDevice.findMany({
        where: {
          user_id: payload.userId,
          endpoint: { not: null },
          p256dh: { not: null },
          auth: { not: null },
        },
      });

      if (devices.length === 0) {
        if (!deps.sendPushNotification && !hasVapid) {
          console.log(`[push][dev] user=${payload.userId} title="${payload.title}"`);
        }
        return;
      }

      const pushSender =
        deps.sendPushNotification ??
        (hasVapid
          ? (sub: PushSubscriptionInput, body: string) => webpush.sendNotification(sub, body)
          : null);

      if (!pushSender) {
        console.log(`[push][dev] VAPID not configured — user=${payload.userId} title="${payload.title}"`);
        return;
      }

      const serialized = JSON.stringify({
        title: payload.title,
        body: payload.body,
        url: payload.appointmentId ? `/appointments/${payload.appointmentId}` : '/',
      });

      for (const device of devices) {
        try {
          await pushSender(
            {
              endpoint: device.endpoint!,
              keys: {
                p256dh: device.p256dh!,
                auth: device.auth!,
              },
            },
            serialized
          );
        } catch (err) {
          const statusCode = (err as { statusCode?: number }).statusCode;
          if (statusCode === 410 || statusCode === 404) {
            await prisma.registeredDevice.deleteMany({ where: { id: device.id } });
            continue;
          }
          throw err;
        }
      }
    },

    async sendEmail(payload: EmailPayload): Promise<void> {
      // TODO (H-03): Upgrade this minimal text/HTML body to a branded CAT HTML template
      // with deep-link buttons and EN/VI localization when reviewing email UX.
      const html = `<div style="font-family:sans-serif;line-height:1.5">
        <h2 style="margin:0 0 8px">${escapeHtml(payload.subject)}</h2>
        <pre style="font-family:inherit;white-space:pre-wrap;margin:0">${escapeHtml(payload.text)}</pre>
      </div>`;

      const mail = {
        from: env.SMTP_FROM,
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
        html,
      };

      if (deps.sendMail) {
        await deps.sendMail(mail);
        return;
      }

      if (transporter) {
        await transporter.sendMail(mail);
        return;
      }

      console.log(`[email][dev] SMTP not configured — to=${payload.to} subject="${payload.subject}"`);
    },
  };
}
