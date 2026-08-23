import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { app } from '../server.js';

// Regression tests for fixed bugs:
// - config upserts re-referencing $n (placeholder conversion 500)
// - analyses themes/emotions returned as raw JSON strings
// - cross-tenant analysis writes (review_id globally UNIQUE)
// - sentiment label normalization vs DB CHECK constraint
// - notifications routes require auth

let server;
let baseUrl;
let cookie = '';

function api(method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers['Cookie'] = cookie;
  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  }).then(async res => {
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) {
      const match = setCookie.match(/token=([^;]+)/);
      if (match) cookie = `token=${match[1]}`;
    }
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  });
}

before(async () => {
  process.env.DB_PATH = ':memory:';
  process.env.JWT_SECRET = 'regression-test-secret';
  process.env.SYNC_ENCRYPTION_KEY = 'a'.repeat(64);
  process.env.NODE_ENV = 'test';
  await new Promise((resolve) => {
    server = createServer(app);
    server.listen(0, () => {
      baseUrl = `http://localhost:${server.address().port}`;
      resolve();
    });
  });
});

after(() => {
  server?.close();
});

describe('fixed-bug regressions', () => {
  let businessId;
  let reviewId;

  before(async () => {
    await api('POST', '/api/auth/signup', { email: 'regress@test.com', password: 'TestPass123!', businessName: 'Biz A' });
    const biz = await api('GET', '/api/businesses');
    businessId = biz.data.businesses[0].id;
  });

  it('POST /api/alerts/config upsert works twice ($n rereference bug)', async () => {
    for (const threshold of [30, 50]) {
      const { status } = await api('POST', '/api/alerts/config', {
        businessId, enabled: true, thresholdScore: threshold,
      });
      assert.equal(status, 200);
    }
  });

  it('POST /api/briefings/config upsert works twice', async () => {
    for (const time of ['09:00', '10:30']) {
      const { status } = await api('POST', '/api/briefings/config', {
        businessId, enabled: true, frequency: 'daily', timeOfDay: time,
      });
      assert.equal(status, 200);
    }
  });

  it('POST /api/sync/config upsert works twice', async () => {
    for (const interval of [360, 720]) {
      const { status } = await api('POST', '/api/sync/config', {
        businessId, platform: 'google', apiKey: 'k-' + interval, externalId: 'ext-1',
        syncIntervalMinutes: interval,
      });
      assert.equal(status, 200);
    }
  });

  it('analysis POST normalizes bad labels and parses themes back to arrays', async () => {
    const added = await api('POST', '/api/reviews', {
      reviews: [{ rawText: 'Great service, loved it.', starRating: 5 }],
    });
    reviewId = added.data.reviews[0].id;

    const { status, data } = await api('POST', '/api/analyses', {
      reviewId,
      // AI output that violates the DB CHECK constraints as-is
      sentimentScore: 250,
      sentimentLabel: 'Positive ',
      themes: ['service'],
      emotions: ['joy'],
    });
    assert.equal(status, 200);
    assert.equal(data.analysis.sentimentLabel, 'positive');
    assert.ok(data.analysis.sentimentScore <= 100);
    assert.deepEqual(data.analysis.themes, ['service'], 'themes must be a parsed array');
  });

  it('analysis for another business review is rejected', async () => {
    // Second user + second business
    const savedCookie = cookie;
    cookie = '';
    await api('POST', '/api/auth/signup', { email: 'intruder@test.com', password: 'TestPass123!', businessName: 'Biz B' });
    const { status, data } = await api('POST', '/api/analyses', {
      reviewId, // belongs to Biz A
      sentimentScore: 10,
      sentimentLabel: 'negative',
    });
    assert.equal(status, 404, 'must not overwrite another tenant’s analysis');
    assert.equal(data.analysis, undefined);
    cookie = savedCookie;
  });

  it('notifications endpoints require auth', async () => {
    const savedCookie = cookie;
    cookie = '';
    const { status } = await api('GET', '/api/notifications');
    assert.equal(status, 401);
    cookie = savedCookie;
  });

  it('notifications list works when authenticated', async () => {
    const { status, data } = await api('GET', '/api/notifications');
    assert.equal(status, 200);
    assert.ok(Array.isArray(data.notifications));
  });

  it('/auth/me returns camelCase fields', async () => {
    const { data } = await api('GET', '/api/auth/me');
    assert.equal(data.user.subscriptionTier, 'free');
    assert.ok(data.user.businessName === 'Biz A', 'businessName must be camelCase');
  });
});
