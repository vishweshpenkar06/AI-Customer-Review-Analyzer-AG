import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { app } from '../server.js';
import { pool } from '../db.js';

// Regression tests for fixed bugs:
// - config upserts re-referencing $n (placeholder conversion 500)
// - analyses themes/emotions returned as raw JSON strings
// - cross-tenant analysis writes (review_id globally UNIQUE)
// - sentiment label normalization vs DB CHECK constraint
// - notifications routes require auth

let server;
let baseUrl;
let cookie = '';
let csrf = '';

function api(method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  const cookies = [cookie, csrf ? `csrf=${csrf}` : ''].filter(Boolean).join('; ');
  if (cookies) headers['Cookie'] = cookies;
  if (csrf) headers['X-CSRF-Token'] = csrf;
  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  }).then(async res => {
    const setCookies = res.headers.getSetCookie?.()
      || [res.headers.get('set-cookie')].filter(Boolean);
    for (const raw of setCookies) {
      const pair = raw.split(';')[0];
      const eq = pair.indexOf('=');
      if (eq === -1) continue;
      const name = pair.slice(0, eq);
      const value = pair.slice(eq + 1);
      if (name === 'token') cookie = `token=${value}`;
      if (name === 'csrf') csrf = value;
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

  it('signup rejects passwords shorter than 8 characters', async () => {
    const { status, data } = await api('POST', '/api/auth/signup', {
      email: 'short@test.com', password: 'short',
    });
    assert.equal(status, 400);
    assert.match(data.error, /8 characters/);
  });

  it('signup returns the same camelCase user shape as login', async () => {
    const savedCookie = cookie;
    const { status, data } = await api('POST', '/api/auth/signup', {
      email: 'shape@test.com', password: 'TestPass123!', businessName: 'Shape Biz',
    });
    cookie = savedCookie;
    assert.equal(status, 200);
    assert.equal(data.user.businessName, 'Shape Biz');
    assert.ok(data.user.business_id, 'business_id must be present');
    assert.equal(data.user.business_name, undefined, 'snake_case must not leak');
  });

  it('a genuine sentiment score of 0 is preserved, not rounded up to 50', async () => {
    const { status, data } = await api('POST', '/api/analyses', {
      reviewId, sentimentScore: 0, sentimentLabel: 'negative',
    });
    assert.equal(status, 200);
    assert.equal(data.analysis.sentimentScore, 0);
    assert.equal(data.analysis.sentimentLabel, 'negative');
  });

  it('PUT /auth/me accepts boolean onboardingComplete (SQLite cannot bind booleans)', async () => {
    const { status, data } = await api('PUT', '/api/auth/me', { onboardingComplete: true });
    assert.equal(status, 200);
    assert.equal(data.user.onboardingComplete, 1);
  });

  it('alert config keeps the stored webhook when a later save omits it', async () => {
    const url = 'https://hooks.slack.com/services/T000/B000/X1234567';
    await api('POST', '/api/alerts/config', {
      businessId, enabled: true, thresholdScore: 20, webhookUrl: url,
    });
    // Settings GET masks the URL, so the form resubmits without it
    await api('POST', '/api/alerts/config', {
      businessId, enabled: true, thresholdScore: 25,
    });
    const { data } = await api('GET', '/api/alerts/config');
    assert.equal(data.config.webhook_url, `••••${url.slice(-8)}`);
    assert.equal(data.config.threshold_score, 25);
  });

  it('sample data loads once, seeds analyses, and is removable', async () => {
    const first = await api('POST', `/api/businesses/${businessId}/sample`, {});
    assert.equal(first.status, 200);
    assert.ok(first.data.added > 10, 'should insert a meaningful sample set');

    const second = await api('POST', `/api/businesses/${businessId}/sample`, {});
    assert.equal(second.data.added, 0, 'loading twice must not duplicate');

    const reviews = await api('GET', '/api/reviews');
    assert.ok(reviews.data.reviews.some(r => r.isSample), 'sample reviews are flagged');

    const analyses = await api('GET', '/api/analyses');
    assert.ok(analyses.data.analyses.length >= first.data.added, 'sample analyses must exist');

    const removed = await api('DELETE', `/api/businesses/${businessId}/sample`);
    assert.equal(removed.status, 200);
    assert.equal(removed.data.deleted, first.data.added);
    const after = await api('GET', '/api/reviews');
    assert.ok(after.data.reviews.every(r => !r.isSample), 'all sample rows removed');
  });

  it('feedback requires a message and is stored', async () => {
    const empty = await api('POST', '/api/feedback', { message: '   ' });
    assert.equal(empty.status, 400);

    const ok = await api('POST', '/api/feedback', {
      type: 'idea', message: 'Please add a weekly WhatsApp digest',
    });
    assert.equal(ok.status, 200);

    const { rows } = await pool.query(
      'SELECT type, message FROM feedback WHERE business_id = $1 ORDER BY created_at DESC LIMIT 1',
      [businessId]
    );
    assert.equal(rows[0].type, 'idea');
    assert.equal(rows[0].message, 'Please add a weekly WhatsApp digest');
  });

  it('state-changing requests without the CSRF header are rejected', async () => {
    const res = await fetch(`${baseUrl}/api/businesses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ name: 'No CSRF token' }),
    });
    assert.equal(res.status, 403);
  });

  it('PUT /auth/me cannot set subscriptionTier from the client', async () => {
    const { status, data } = await api('PUT', '/api/auth/me', { subscriptionTier: 'pro' });
    assert.equal(status, 200);
    assert.equal(data.user.subscriptionTier, 'free');
  });

  it('GET /auth/export returns account data without the password hash', async () => {
    const { status, data } = await api('GET', '/api/auth/export');
    assert.equal(status, 200);
    assert.equal(data.user.email, 'regress@test.com');
    assert.ok(Array.isArray(data.reviews));
    assert.ok(Array.isArray(data.businesses));
    assert.ok(!JSON.stringify(data).includes('password_hash'));
  });

  it('X-Business-Id scopes reviews to a member business', async () => {
    const biz = await api('POST', '/api/businesses', { name: 'Second Biz' });
    const secondId = biz.data.business.id;

    const headers = { 'Content-Type': 'application/json', Cookie: `${cookie}; csrf=${csrf}`, 'X-CSRF-Token': csrf, 'X-Business-Id': secondId };
    const addedRes = await fetch(`${baseUrl}/api/reviews`, {
      method: 'POST', headers,
      body: JSON.stringify({ reviews: [{ rawText: 'Scoped review for second business.', starRating: 4 }] }),
    });
    assert.equal(addedRes.status, 200);
    const added = await addedRes.json();
    assert.equal(added.reviews.length, 1);

    const scopedRes = await fetch(`${baseUrl}/api/reviews`, { headers: { Cookie: `${cookie}; csrf=${csrf}`, 'X-Business-Id': secondId } });
    const scoped = await scopedRes.json();
    assert.ok(scoped.reviews.some(r => r.rawText.includes('Scoped review')));

    const unscoped = await api('GET', '/api/reviews');
    assert.ok(!unscoped.data.reviews.some(r => r.rawText.includes('Scoped review')), 'default business must not leak scoped reviews');
  });

  it('DELETE /auth/account requires the password and removes the user', async () => {
    const jar = { cookie: '', csrf: '' };
    async function raw(method, path, body, useJar = true) {
      const headers = { 'Content-Type': 'application/json' };
      const parts = [jar.cookie, jar.csrf ? `csrf=${jar.csrf}` : ''].filter(Boolean).join('; ');
      if (useJar && parts) headers.Cookie = parts;
      if (useJar && jar.csrf) headers['X-CSRF-Token'] = jar.csrf;
      const res = await fetch(`${baseUrl}${path}`, {
        method, headers, body: body ? JSON.stringify(body) : undefined, redirect: 'manual',
      });
      const setCookies = res.headers.getSetCookie?.() || [res.headers.get('set-cookie')].filter(Boolean);
      for (const rawCookie of setCookies) {
        const pair = rawCookie.split(';')[0];
        const eq = pair.indexOf('=');
        const name = pair.slice(0, eq);
        const value = pair.slice(eq + 1);
        if (name === 'token') jar.cookie = `token=${value}`;
        if (name === 'csrf') jar.csrf = value;
      }
      return { status: res.status, data: await res.json().catch(() => ({})) };
    }

    const signup = await raw('POST', '/api/auth/signup', {
      email: 'victim@test.com', password: 'VictimPass123!', businessName: 'Victim Biz',
    });
    assert.equal(signup.status, 200);

    const wrong = await raw('DELETE', '/api/auth/account', { password: 'wrong-password' });
    assert.equal(wrong.status, 401);

    const deleted = await raw('DELETE', '/api/auth/account', { password: 'VictimPass123!' });
    assert.equal(deleted.status, 200);

    const login = await raw('POST', '/api/auth/login', {
      email: 'victim@test.com', password: 'VictimPass123!',
    }, false);
    assert.equal(login.status, 401);
  });

  it('DELETE /reviews clears derived chat and notification data', async () => {
    await pool.query(
      'INSERT INTO chat_history (business_id, role, text) VALUES ($1, $2, $3)',
      [businessId, 'user', 'private question']
    );
    await pool.query(
      'INSERT INTO notifications (business_id, type, title) VALUES ($1, $2, $3)',
      [businessId, 'alert', 'private alert']
    );

    const { status } = await api('DELETE', '/api/reviews');
    assert.equal(status, 200);

    const chat = await pool.query('SELECT COUNT(*) AS c FROM chat_history WHERE business_id = $1', [businessId]);
    const notifs = await pool.query('SELECT COUNT(*) AS c FROM notifications WHERE business_id = $1', [businessId]);
    assert.equal(Number(chat.rows[0].c), 0);
    assert.equal(Number(notifs.rows[0].c), 0);
  });
});
