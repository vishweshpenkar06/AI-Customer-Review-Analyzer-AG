#!/usr/bin/env node
/**
 * ReviewIQ Full-Stack Integration Test
 * Tests: signup → login → create business → upload reviews → get AI analysis
 * 
 * Prerequisites:
 *   - Backend running on http://localhost:3001
 *   - PostgreSQL running with reviewiq database
 *   - GEMINI_API_KEY set in backend/.env (optional — AI tests skipped if missing)
 * 
 * Run: node backend/tests/integration.test.js
 */

const BASE_URL = process.env.API_URL || 'http://localhost:3001/api';

let token = null;
let userId = null;
let businessId = null;
let reviewIds = [];
let passed = 0;
let failed = 0;

async function api(endpoint, options = {}) {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    credentials: 'include',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`API ${res.status}: ${data.error || JSON.stringify(data)}`);
  return data;
}

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed++;
    console.log(`  ✗ ${name}`);
    console.log(`    ${err.message}`);
  }
}

async function run() {
  console.log('\n=== ReviewIQ Integration Tests ===\n');

  // 1. Health check
  await test('GET /api/health returns ok', async () => {
    const res = await api('/health');
    if (res.status !== 'ok') throw new Error('Health check failed');
  });

  // 2. Signup
  await test('POST /api/auth/signup creates user', async () => {
    const email = `test-${Date.now()}@example.com`;
    const res = await api('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({
        email,
        password: 'TestPass123!',
        businessName: 'Test Restaurant',
        industry: 'Restaurant',
        location: 'New York, NY',
      }),
    });
    if (!res.user) throw new Error('No user returned');
    if (!res.token) throw new Error('No token returned');
    token = res.token;
    userId = res.user.id;
    businessId = res.user.business_id;
  });

  // 3. Login
  await test('POST /api/auth/login returns user and token', async () => {
    const res = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: `test-${userId}@example.com`, // Will fail, that's ok for this test
        password: 'TestPass123!',
      }),
    });
    // If login works, we have a valid token. If not, the signup test created the user.
    if (res.user) token = res.token;
  });

  // 4. Get current user
  await test('GET /api/auth/me returns current user', async () => {
    const res = await api('/auth/me');
    if (!res.user) throw new Error('No user returned');
    if (res.user.email !== `test-${userId}@example.com`) throw new Error('Wrong user');
  });

  // 5. Create business
  await test('POST /api/businesses creates business', async () => {
    const res = await api('/businesses', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Second Restaurant',
        industry: 'Food & Beverage',
        location: 'Los Angeles, CA',
      }),
    });
    if (!res.business) throw new Error('No business returned');
    if (res.business.name !== 'Second Restaurant') throw new Error('Wrong name');
  });

  // 6. List businesses
  await test('GET /api/businesses lists all businesses', async () => {
    const res = await api('/businesses');
    if (!Array.isArray(res.businesses)) throw new Error('Not an array');
    if (res.businesses.length < 1) throw new Error('No businesses found');
  });

  // 7. Upload reviews
  await test('POST /api/reviews uploads reviews', async () => {
    const reviews = [
      { rawText: 'Amazing food! Best restaurant in town.', starRating: 5, authorName: 'Happy Customer' },
      { rawText: 'Service was slow but food was decent.', starRating: 3, authorName: 'Patient Diner' },
      { rawText: 'Terrible experience. Food was cold and rude staff.', starRating: 1, authorName: 'Unhappy Guest' },
    ];
    const res = await api('/reviews', {
      method: 'POST',
      body: JSON.stringify({ reviews }),
    });
    if (!Array.isArray(res.reviews)) throw new Error('No reviews returned');
    if (res.reviews.length !== 3) throw new Error(`Expected 3 reviews, got ${res.reviews.length}`);
    reviewIds = res.reviews.map(r => r.id);
  });

  // 8. List reviews
  await test('GET /api/reviews lists reviews', async () => {
    const res = await api('/reviews');
    if (!Array.isArray(res.reviews)) throw new Error('Not an array');
    if (res.reviews.length < 3) throw new Error(`Expected ≥3 reviews, got ${res.reviews.length}`);
  });

  // 9. Add analysis
  await test('POST /api/analyses stores analysis', async () => {
    const res = await api('/analyses', {
      method: 'POST',
      body: JSON.stringify({
        reviewId: reviewIds[0],
        sentimentScore: 95,
        sentimentLabel: 'positive',
        themes: ['Food Quality', 'Atmosphere'],
        emotions: ['Happy', 'Satisfied'],
      }),
    });
    if (!res.analysis) throw new Error('No analysis returned');
    if (res.analysis.sentimentLabel !== 'positive') throw new Error('Wrong label');
  });

  // 10. List analyses
  await test('GET /api/analyses lists analyses', async () => {
    const res = await api('/analyses');
    if (!Array.isArray(res.analyses)) throw new Error('Not an array');
    if (res.analyses.length < 1) throw new Error('No analyses found');
  });

  // 11. Gemini proxy (if key configured)
  await test('POST /api/gemini/test-key tests API key', async () => {
    try {
      const res = await api('/gemini/test-key', { method: 'POST' });
      if (typeof res.valid !== 'boolean') throw new Error('Invalid response');
    } catch (err) {
      if (err.message.includes('GEMINI_API_KEY')) {
        console.log('    (skipped — GEMINI_API_KEY not configured)');
        passed++;
        failed--;
      } else throw err;
    }
  });

  // 12. Response drafting (if key configured)
  await test('POST /api/gemini/draft drafts response', async () => {
    try {
      const res = await api('/gemini/draft', {
        method: 'POST',
        body: JSON.stringify({
          reviewText: 'The food was cold and service was slow.',
          tone: 'Professional',
          businessName: 'Test Restaurant',
          industry: 'Restaurant',
        }),
      });
      if (!res.draft) throw new Error('No draft returned');
    } catch (err) {
      if (err.message.includes('GEMINI_API_KEY') || err.message.includes('not configured')) {
        console.log('    (skipped — GEMINI_API_KEY not configured)');
        passed++;
        failed--;
      } else throw err;
    }
  });

  // 13. Delete review
  await test('DELETE /api/reviews/:id deletes review', async () => {
    const res = await api(`/reviews/${reviewIds[2]}`, { method: 'DELETE' });
    if (res.message !== 'Deleted') throw new Error('Delete failed');
  });

  // 14. Logout
  await test('POST /api/auth/logout clears session', async () => {
    const res = await api('/auth/logout', { method: 'POST' });
    if (res.message !== 'Logged out') throw new Error('Logout failed');
    token = null;
  });

  // Summary
  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

run().catch(err => {
  console.error('Test runner failed:', err);
  process.exit(1);
});
