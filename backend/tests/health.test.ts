import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/app.js';

describe('Healthcheck API', () => {
  const appPromise = buildApp();

  after(async () => {
    const app = await appPromise;
    await app.close();
  });

  it('GET /api/health returns 200 ok', async () => {
    const app = await appPromise;
    const res = await app.inject({
      method: 'GET',
      url: '/api/health',
    });

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { status: 'ok', service: 'cat-api', db: 'connected' });
  });
});
