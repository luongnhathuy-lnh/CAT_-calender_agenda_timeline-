import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

const TEST_PREFIX = `t21-auth-${Date.now()}`;

function extractCookie(setCookieHeader: string | string[] | undefined, name: string): string | null {
  if (!setCookieHeader) return null;
  const list = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  for (const raw of list) {
    const firstPart = raw.split(';')[0];
    if (firstPart.startsWith(`${name}=`)) {
      return firstPart;
    }
  }
  return null;
}

describe('Auth & Profile API (FR-01, FR-06 — Test-first)', () => {
  let app: FastifyInstance;
  let capturedResetToken: string | null = null;

  const email = `${TEST_PREFIX}-user@cat.dev`;
  const password = 'Password123!';
  const newPassword = 'NewPassword456!';

  before(async () => {
    app = await buildApp({
      onPasswordResetToken: (_targetEmail, token) => {
        capturedResetToken = token;
      },
    });
  });

  after(async () => {
    await prisma.user.deleteMany({
      where: { email: { startsWith: TEST_PREFIX } },
    });
    await app.close();
    await prisma.$disconnect();
  });

  it('FR-01: POST /api/auth/register creates user, default notification_settings (enabled, 07:00), and sets refresh cookie', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        email,
        password,
        full_name: 'Nguyen Nhat Minh',
        timezone: 'Asia/Ho_Chi_Minh',
      },
    });

    assert.equal(res.statusCode, 201);
    const body = res.json();
    assert.ok(body.access_token);
    assert.equal(body.user.email, email);
    assert.equal(body.user.full_name, 'Nguyen Nhat Minh');
    assert.equal(body.user.timezone, 'Asia/Ho_Chi_Minh');
    assert.equal(body.user.password_hash, undefined);

    const refreshCookie = extractCookie(res.headers['set-cookie'], 'refresh_token');
    assert.ok(refreshCookie, 'Expected HttpOnly refresh_token cookie');

    // Verify default notification_settings created in DB
    const settings = await prisma.notificationSetting.findUnique({
      where: { user_id: body.user.id },
    });
    assert.ok(settings);
    assert.equal(settings.morning_summary_enabled, true);
    assert.equal(settings.morning_summary_time, '07:00');
  });

  it('FR-01: POST /api/auth/register rejects duplicate email with 409', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        email,
        password,
        full_name: 'Duplicate User',
        timezone: 'Asia/Ho_Chi_Minh',
      },
    });

    assert.equal(res.statusCode, 409);
  });

  it('FR-01: POST /api/auth/login succeeds with valid credentials and fails 401 with wrong password', async () => {
    const badRes = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email, password: 'WrongPassword!' },
    });
    assert.equal(badRes.statusCode, 401);

    const okRes = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email, password },
    });
    assert.equal(okRes.statusCode, 200);
    const body = okRes.json();
    assert.ok(body.access_token);
    assert.equal(body.user.email, email);
    assert.ok(extractCookie(okRes.headers['set-cookie'], 'refresh_token'));
  });

  it('FR-01: POST /api/auth/refresh issues new access_token and POST /api/auth/logout revokes it', async () => {
    const loginRes = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email, password },
    });
    const refreshCookie = extractCookie(loginRes.headers['set-cookie'], 'refresh_token');
    assert.ok(refreshCookie);

    const refreshRes = await app.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      headers: { cookie: refreshCookie },
    });
    assert.equal(refreshRes.statusCode, 200);
    assert.ok(refreshRes.json().access_token);
    const rotatedCookie = extractCookie(refreshRes.headers['set-cookie'], 'refresh_token');
    assert.ok(rotatedCookie);

    const logoutRes = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { cookie: rotatedCookie },
    });
    assert.equal(logoutRes.statusCode, 204);

    // Refreshing with revoked cookie must fail
    const afterLogoutRes = await app.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      headers: { cookie: rotatedCookie },
    });
    assert.equal(afterLogoutRes.statusCode, 401);
  });

  it('FR-06: GET /api/users/me & PUT /api/users/me require auth and validate IANA timezone', async () => {
    const unauthRes = await app.inject({ method: 'GET', url: '/api/users/me' });
    assert.equal(unauthRes.statusCode, 401);

    const loginRes = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email, password },
    });
    const token = loginRes.json().access_token as string;

    const meRes = await app.inject({
      method: 'GET',
      url: '/api/users/me',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(meRes.statusCode, 200);
    assert.equal(meRes.json().email, email);

    const badTzRes = await app.inject({
      method: 'PUT',
      url: '/api/users/me',
      headers: { authorization: `Bearer ${token}` },
      payload: { full_name: 'Minh Updated', timezone: 'Invalid/Zone_XYZ' },
    });
    assert.equal(badTzRes.statusCode, 400);

    const okUpdateRes = await app.inject({
      method: 'PUT',
      url: '/api/users/me',
      headers: { authorization: `Bearer ${token}` },
      payload: { full_name: 'Minh Updated', timezone: 'Asia/Tokyo' },
    });
    assert.equal(okUpdateRes.statusCode, 200);
    assert.equal(okUpdateRes.json().full_name, 'Minh Updated');
    assert.equal(okUpdateRes.json().timezone, 'Asia/Tokyo');
  });

  it('FR-01: Forgot & Reset password revokes old sessions and allows login with new password', async () => {
    // Unknown email still returns 200 (no email enumeration)
    const unknownRes = await app.inject({
      method: 'POST',
      url: '/api/auth/forgot-password',
      payload: { email: `${TEST_PREFIX}-nobody@cat.dev` },
    });
    assert.equal(unknownRes.statusCode, 200);

    capturedResetToken = null;
    const forgotRes = await app.inject({
      method: 'POST',
      url: '/api/auth/forgot-password',
      payload: { email },
    });
    assert.equal(forgotRes.statusCode, 200);
    assert.ok(capturedResetToken, 'Expected reset token to be generated for registered email');

    const resetRes = await app.inject({
      method: 'POST',
      url: '/api/auth/reset-password',
      payload: { token: capturedResetToken, new_password: newPassword },
    });
    assert.equal(resetRes.statusCode, 200);

    // Reusing the same token must fail
    const reuseRes = await app.inject({
      method: 'POST',
      url: '/api/auth/reset-password',
      payload: { token: capturedResetToken, new_password: newPassword },
    });
    assert.equal(reuseRes.statusCode, 400);

    // Old password fails, new password succeeds
    const oldLoginRes = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      remoteAddress: '198.51.100.10',
      payload: { email, password },
    });
    assert.equal(oldLoginRes.statusCode, 401);

    const newLoginRes = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      remoteAddress: '198.51.100.11',
      payload: { email, password: newPassword },
    });
    assert.equal(newLoginRes.statusCode, 200);
  });
});
