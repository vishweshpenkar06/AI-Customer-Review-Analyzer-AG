import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { app } from '../server.js';

// ponytail: full-stack smoke test — spins up the real backend against a test DB,
// runs: signup → login → create business → upload reviews → verify responses.
// No mocks, no shortcuts. This is the Prompt 5 integration test.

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
  process.env.JWT_SECRET = 'integration-test-secret';
  process.env.NODE_ENV = 'test';
  process.env.FRONTEND_URL = 'http://localhost:0';

  // Start server on random port
  await new Promise((resolve) => {
    server = createServer(app);
    server.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://localhost:${port}`;
      resolve();
    });
  });
});

after(() => {
  server?.close();
});

describe('Full-stack smoke test', () => {
  let businessId;

  it('GET /api/health returns ok', async () => {
    const { status, data } = await api('GET', '/api/health');
    assert.equal(status, 200);
    assert.equal(data.status, 'ok');
  });

  it('POST /api/auth/signup creates a user', async () => {
    const { status, data } = await api('POST', '/api/auth/signup', {
      email: 'integration@test.com',
      password: 'TestPass123!',
      businessName: 'Test Restaurant',
      industry: 'Restaurant & Café',
      location: 'Test City',
    });
    assert.equal(status, 200);
    assert.ok(data.user?.id || data.user?.email, 'User should be returned');
  });

  it('POST /api/auth/login authenticates and sets cookie', async () => {
    const { status, data } = await api('POST', '/api/auth/login', {
      email: 'integration@test.com',
      password: 'TestPass123!',
    });
    assert.equal(status, 200);
    assert.ok(data.user?.id || data.user?.email, 'User should be returned');
    assert.ok(cookie.includes('token='), 'JWT cookie should be set');
  });

  it('GET /api/auth/me returns current user', async () => {
    const { status, data } = await api('GET', '/api/auth/me');
    assert.equal(status, 200);
    assert.ok(data.user?.id, 'User should have an id');
  });

  it('GET /api/businesses lists businesses', async () => {
    const { status, data } = await api('GET', '/api/businesses');
    assert.equal(status, 200);
    assert.ok(Array.isArray(data.businesses), 'Should return businesses array');
    if (data.businesses.length > 0) {
      businessId = data.businesses[0].id;
    }
  });

  it('POST /api/reviews adds reviews', async () => {
    if (!businessId) {
      const biz = await api('POST', '/api/businesses', { name: 'Integration Biz', industry: 'Other' });
      businessId = biz.data.business?.id;
    }
    assert.ok(businessId, 'Need a business to add reviews');

    const { status, data } = await api('POST', '/api/reviews', {
      reviews: [
        { rawText: 'The food was absolutely amazing! Best restaurant in town.', starRating: 5 },
        { rawText: 'Terrible experience. Cold food and rude staff.', starRating: 1 },
      ],
    });
    assert.equal(status, 200);
    assert.ok(data.reviews?.length >= 1, 'Should return inserted reviews');
  });

  it('GET /api/reviews lists reviews for business', async () => {
    const { status, data } = await api('GET', '/api/reviews');
    assert.equal(status, 200);
    assert.ok(Array.isArray(data.reviews), 'Should return reviews array');
    assert.ok(data.reviews.length >= 2, 'Should have at least 2 reviews');
  });

  it('GET /api/health still works after full flow', async () => {
    const { status, data } = await api('GET', '/api/health');
    assert.equal(status, 200);
    assert.equal(data.status, 'ok');
  });
});
