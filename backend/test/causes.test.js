import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { app } from '../server.js';

let server;
let baseUrl;
let cookie = '';
let csrf = '';
let businessId;

function api(method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  const cookies = [cookie, csrf ? `csrf=${csrf}` : ''].filter(Boolean).join('; ');
  if (cookies) headers.Cookie = cookies;
  if (csrf) headers['X-CSRF-Token'] = csrf;
  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  }).then(async res => {
    const setCookies = res.headers.getSetCookie?.() || [res.headers.get('set-cookie')].filter(Boolean);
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
  process.env.JWT_SECRET = 'cause-test-secret';
  process.env.SYNC_ENCRYPTION_KEY = 'a'.repeat(64);
  process.env.NODE_ENV = 'test';
  await new Promise(resolve => {
    server = createServer(app);
    server.listen(0, () => {
      baseUrl = `http://localhost:${server.address().port}`;
      resolve();
    });
  });
  const { data } = await api('POST', '/api/auth/signup', {
    email: 'causes@test.com', password: 'CausesPass123!', businessName: 'Cause Hotel',
    industry: 'Hotel & Hospitality',
  });
  businessId = data.user.business_id;
});

after(() => {
  server?.close();
});

describe('Cause engine flow', () => {
  it('loads sample causes without an AI key', async () => {
    const sample = await api('POST', `/api/businesses/${businessId}/sample`, {});
    assert.equal(sample.status, 200);
    assert.ok(sample.data.added > 10);

    const home = await api('GET', `/api/businesses/${businessId}/home`);
    assert.equal(home.status, 200);
    assert.equal(home.data.reviews, sample.data.added);
    assert.equal(home.data.causes.length, 3);
    assert.ok(home.data.needsReply > 0);
    assert.ok(home.data.headline.length > 10);

    const causes = await api('GET', `/api/businesses/${businessId}/causes?window=30`);
    assert.equal(causes.status, 200);
    assert.ok(causes.data.causes.length > 0);
    const top = causes.data.causes[0];
    assert.ok(top.impact > 0);
    assert.ok(top.quotes.length > 0);
    assert.equal(causes.data.needsAnalysis, false);
  });

  it('generates cached fixes and tracks status', async () => {
    const causes = await api('GET', `/api/businesses/${businessId}/causes`);
    const top = causes.data.causes[0];

    const generated = await api('POST', `/api/businesses/${businessId}/causes/${top.aspect}/fixes`, {});
    assert.equal(generated.status, 200);
    assert.equal(generated.data.fixes.length, 3);
    assert.equal(generated.data.cached, false);

    const again = await api('POST', `/api/businesses/${businessId}/causes/${top.aspect}/fixes`, {});
    assert.equal(again.data.cached, true);

    const fix = generated.data.fixes[0];
    const done = await api('PATCH', `/api/businesses/${businessId}/fixes/${fix.id}`, { status: 'done' });
    assert.equal(done.status, 200);
    assert.equal(done.data.fix.status, 'done');
    assert.ok(done.data.fix.baseline_mentions >= 0);

    const impact = await api('GET', `/api/businesses/${businessId}/fixes/${fix.id}/impact`);
    assert.equal(impact.status, 200);
    assert.equal(impact.data.status, 'not_enough_time');
  });

  it('analyzes a pending review with the deterministic fallback and reports progress', async () => {
    const added = await api('POST', '/api/reviews', {
      reviews: [{
        rawText: 'The room was very noisy at night and the wifi did not work at all.',
        starRating: 2,
      }],
    });
    assert.equal(added.status, 200);

    const queued = await api('POST', `/api/businesses/${businessId}/analyze`, {});
    assert.equal(queued.status, 200);
    assert.ok(queued.data.jobId, 'expected an analysis job');

    let job;
    for (let i = 0; i < 40; i += 1) {
      const res = await api('GET', `/api/jobs/${queued.data.jobId}`);
      assert.equal(res.status, 200);
      job = res.data.job;
      if (job.status === 'done' || job.status === 'failed') break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.equal(job.status, 'done');
    assert.equal(job.done, job.total);

    const causes = await api('GET', `/api/businesses/${businessId}/causes`);
    assert.equal(causes.data.pendingReviews, 0);
    assert.ok(causes.data.causes.some(c => c.aspect === 'noise'));
  });

  it('reports usage and builds a digest preview', async () => {
    const usage = await api('GET', `/api/businesses/${businessId}/usage`);
    assert.equal(usage.status, 200);
    assert.equal(usage.data.limits.reviewsAnalyzed, 150);
    assert.equal(typeof usage.data.reviewsAnalyzed, 'number');

    const preview = await api('POST', `/api/businesses/${businessId}/digest/preview`, {});
    assert.equal(preview.status, 200);
    assert.ok(preview.data.subject.includes('Your week at'));
    assert.ok(preview.data.html.includes('Your week at'));
    assert.ok(Array.isArray(preview.data.causes));
  });

  it('persists reply drafts and tracks status', async () => {
    const reviews = await api('GET', '/api/reviews');
    const negative = reviews.data.reviews.find(r => r.starRating && r.starRating <= 2);
    assert.ok(negative, 'expected a low-rated sample review');

    const drafted = await api('POST', `/api/reviews/${negative.id}/replies`, { tone: 'Professional' });
    assert.equal(drafted.status, 200);
    assert.equal(drafted.data.replies.length, 2);
    assert.ok(drafted.data.replies[0].response_text.length > 10);

    const list = await api('GET', `/api/businesses/${businessId}/replies`);
    assert.ok(list.data.replies.some(r => r.review_id === negative.id));

    const first = drafted.data.replies[0];
    const patched = await api('PATCH', `/api/replies/${first.id}`, { status: 'sent' });
    assert.equal(patched.status, 200);
    assert.equal(patched.data.reply.status, 'sent');
  });
});
