import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

const TEST_PREFIX = `t62-sec-${Date.now()}`;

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

describe('Security Hardening (HB-01, HB-02 — Test-first)', () => {
  let app: FastifyInstance;
  const email = `${TEST_PREFIX}-user@cat.dev`;
  const password = 'Password123!';

  before(async () => {
    app = await buildApp();
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        email,
        password,
        full_name: 'Security Tester',
        timezone: 'Asia/Ho_Chi_Minh',
      },
    });
    assert.equal(res.statusCode, 201);
  });

  after(async () => {
    await prisma.user.deleteMany({
      where: { email: { startsWith: TEST_PREFIX } },
    });
    await app.close();
    await prisma.$disconnect();
  });

  it('HB-01: Responses include security headers from @fastify/helmet', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.ok(res.headers['x-frame-options'], 'Expected x-frame-options header');
  });

  it('HB-02: POST /api/auth/refresh rotates refresh_token and revokes all user sessions on reuse', async () => {
    const loginRes = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email, password },
    });
    assert.equal(loginRes.statusCode, 200);
    const tokenACookie = extractCookie(loginRes.headers['set-cookie'], 'refresh_token');
    assert.ok(tokenACookie);

    // Refresh with token A -> returns new access_token and rotates cookie to token B
    const refresh1 = await app.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      headers: { cookie: tokenACookie },
    });
    assert.equal(refresh1.statusCode, 200);
    assert.ok(refresh1.json().access_token);
    const tokenBCookie = extractCookie(refresh1.headers['set-cookie'], 'refresh_token');
    assert.ok(tokenBCookie, 'Expected rotated refresh_token cookie');
    assert.notEqual(tokenBCookie, tokenACookie, 'Rotated cookie must differ from old cookie');

    // Reuse old revoked token A -> 401 AND revokes all active tokens (including token B)
    const reuseRes = await app.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      headers: { cookie: tokenACookie },
    });
    assert.equal(reuseRes.statusCode, 401);

    // Token B must now also be revoked because reuse was detected
    const afterReuseRes = await app.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      headers: { cookie: tokenBCookie },
    });
    assert.equal(afterReuseRes.statusCode, 401);
  });

  it('HB-01: Sensitive auth endpoints enforce 5 req/min/IP rate limit with 429 & Retry-After', async () => {
    const statuses: number[] = [];
    let retryAfter: string | number | string[] | undefined;

    for (let i = 0; i < 6; i++) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/forgot-password',
        payload: { email: `${TEST_PREFIX}-ratelimit@cat.dev` },
        remoteAddress: '203.0.113.42',
      });
      statuses.push(res.statusCode);
      if (res.statusCode === 429) {
        retryAfter = res.headers['retry-after'];
      }
    }

    assert.equal(statuses.slice(0, 5).every((s) => s === 200), true);
    assert.equal(statuses[5], 429);
    assert.ok(retryAfter, 'Expected Retry-After header on 429 response');
  });
});
