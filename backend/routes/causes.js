import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { callGemini } from '../services/geminiClient.js';
import { validateBody } from '../middleware/validate.js';
import { authenticate } from './auth.js';
import {
  PROMPT_VERSION, aggregateCauses, analyzeReviewBatch, generateFixes, headlineFor,
} from '../services/causeEngine.js';

const router = Router();

const FREE_MONTHLY_ANALYSES = 150;
const BATCH_SIZE = 10;
const MAX_REVIEWS_PER_JOB = 100;

function typeForIndustry(industry = '') {
  if (/hotel|hospitality|resort|lodge|guest|homestay/i.test(industry)) return 'hotel';
  if (/restaurant|caf[eé]|food/i.test(industry)) return 'cafe_restaurant';
  return 'shop';
}

async function businessFor(userId, businessId) {
  const { rows } = await pool.query(
    `SELECT b.id, b.name, b.industry, bm.role
     FROM businesses b JOIN business_members bm ON bm.business_id = b.id
     WHERE b.id = $1 AND bm.user_id = $2`,
    [businessId, userId]
  );
  return rows[0] || null;
}

async function usageThisMonth(businessId) {
  const month = new Date().toISOString().slice(0, 7);
  const { rows } = await pool.query(
    'SELECT reviews_analyzed FROM usage WHERE business_id = $1 AND month = $2',
    [businessId, month]
  );
  return { month, used: rows[0]?.reviews_analyzed || 0 };
}

async function aspectRows(businessId, days) {
  const { rows } = await pool.query(
    `SELECT ra.aspect, ra.mood, ra.severity, ra.evidence, ra.review_id, r.review_date
     FROM review_aspects ra
     JOIN reviews r ON r.id = ra.review_id
     WHERE ra.business_id = $1 AND r.review_date >= date('now', $2)`,
    [businessId, `-${days} days`]
  );
  return rows;
}

async function writeAnalyses(analyses, businessId) {
  for (const a of analyses) {
    await pool.query(`
      INSERT INTO review_analyses
        (review_id, business_id, overall, score, language, urgent, urgent_reason, needs_reply, prompt_version, model)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      ON CONFLICT (review_id) DO UPDATE SET
        overall = excluded.overall, score = excluded.score, language = excluded.language,
        urgent = excluded.urgent, urgent_reason = excluded.urgent_reason,
        needs_reply = excluded.needs_reply, prompt_version = excluded.prompt_version,
        model = excluded.model, analyzed_at = datetime('now')
    `, [
      a.review_id, businessId, a.overall, Math.round(a.score), a.language || 'en',
      a.urgent ? 1 : 0, a.urgent_reason || null, a.needs_reply ? 1 : 0,
      PROMPT_VERSION, a.model || 'ai',
    ]);
    await pool.query('DELETE FROM review_aspects WHERE review_id = $1', [a.review_id]);
    for (const aspect of a.aspects) {
      await pool.query(`
        INSERT INTO review_aspects (review_id, business_id, aspect, mood, severity, evidence, owner_can_fix)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        a.review_id, businessId, aspect.aspect, aspect.mood, aspect.severity,
        aspect.evidence, aspect.owner_can_fix ? 1 : 0,
      ]);
    }
  }
}

async function processAnalysisJob(jobId, businessId, businessType, reviews) {
  try {
    for (let i = 0; i < reviews.length; i += BATCH_SIZE) {
      const batch = reviews.slice(i, i + BATCH_SIZE);
      const analyses = await analyzeReviewBatch(batch, businessType);
      await writeAnalyses(analyses, businessId);
      await pool.query('UPDATE ai_jobs SET done = done + $2 WHERE id = $1', [jobId, batch.length]);
    }

    const { month } = await usageThisMonth(businessId);
    await pool.query(
      `INSERT INTO usage (business_id, month, reviews_analyzed)
       VALUES ($1, $2, $3)
       ON CONFLICT (business_id, month) DO UPDATE SET
         reviews_analyzed = usage.reviews_analyzed + excluded.reviews_analyzed`,
      [businessId, month, reviews.length]
    );
    await pool.query(
      "UPDATE ai_jobs SET status = 'done', finished_at = datetime('now') WHERE id = $1",
      [jobId]
    );
  } catch (err) {
    await pool.query(
      "UPDATE ai_jobs SET status = 'failed', error = $2, finished_at = datetime('now') WHERE id = $1",
      [jobId, String(err.message || 'Analysis failed').slice(0, 200)]
    ).catch(() => {});
  }
}

// POST /businesses/:id/analyze — enqueue aspect analysis for pending reviews
router.post('/businesses/:id/analyze', authenticate, async (req, res) => {
  try {
    const business = await businessFor(req.userId, req.params.id);
    if (!business) return res.status(403).json({ error: 'Not a member of this business' });

    const { used, month } = await usageThisMonth(business.id);
    if (used >= FREE_MONTHLY_ANALYSES) {
      return res.status(429).json({
        error: 'Monthly analysis limit reached. Upgrade or try again next month.',
        code: 'quota_reached', limit: FREE_MONTHLY_ANALYSES, used, month,
      });
    }

    const remaining = Math.min(FREE_MONTHLY_ANALYSES - used, MAX_REVIEWS_PER_JOB);
    const { rows: reviews } = await pool.query(
      `SELECT r.id, r.raw_text, r.star_rating, r.review_date
       FROM reviews r
       LEFT JOIN review_analyses ra ON ra.review_id = r.id
       WHERE r.business_id = $1
         AND (ra.review_id IS NULL OR ra.prompt_version < $2)
       ORDER BY r.review_date DESC
       LIMIT $3`,
      [business.id, PROMPT_VERSION, remaining]
    );

    if (!reviews.length) return res.json({ jobId: null, total: 0, message: 'All reviews are analyzed.' });

    const { rows } = await pool.query(
      `INSERT INTO ai_jobs (business_id, kind, status, total)
       VALUES ($1, 'analyze', 'running', $2) RETURNING id`,
      [business.id, reviews.length]
    );
    const jobId = rows[0].id;

    processAnalysisJob(jobId, business.id, typeForIndustry(business.industry), reviews);

    res.json({ jobId, total: reviews.length, remainingQuota: FREE_MONTHLY_ANALYSES - used - reviews.length });
  } catch (err) {
    console.error('Analyze enqueue error:', err);
    res.status(500).json({ error: 'Failed to start analysis' });
  }
});

// GET /jobs/:id — progress
router.get('/jobs/:id', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT j.id, j.status, j.total, j.done, j.error, j.created_at, j.finished_at
       FROM ai_jobs j
       JOIN business_members bm ON bm.business_id = j.business_id
       WHERE j.id = $1 AND bm.user_id = $2`,
      [req.params.id, req.userId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Job not found' });
    res.json({ job: rows[0] });
  } catch {
    res.status(500).json({ error: 'Failed to load job' });
  }
});

// GET /businesses/:id/causes?window=30
router.get('/businesses/:id/causes', authenticate, async (req, res) => {
  try {
    const business = await businessFor(req.userId, req.params.id);
    if (!business) return res.status(403).json({ error: 'Not a member of this business' });

    const windowDays = Math.min(90, Math.max(7, Number(req.query.window) || 30));
    const rows = await aspectRows(business.id, windowDays * 2);
    const causes = aggregateCauses(rows, windowDays);

    const { rows: pending } = await pool.query(
      `SELECT COUNT(*) AS c FROM reviews r
       LEFT JOIN review_analyses ra ON ra.review_id = r.id
       WHERE r.business_id = $1 AND ra.review_id IS NULL`,
      [business.id]
    );

    res.json({
      windowDays,
      causes,
      needsAnalysis: Number(pending[0].c) > 0,
      pendingReviews: Number(pending[0].c),
    });
  } catch (err) {
    console.error('Causes error:', err);
    res.status(500).json({ error: 'Failed to compute causes' });
  }
});

// GET /businesses/:id/causes/:aspect — details, series and fixes
router.get('/businesses/:id/causes/:aspect', authenticate, async (req, res) => {
  try {
    const business = await businessFor(req.userId, req.params.id);
    if (!business) return res.status(403).json({ error: 'Not a member of this business' });

    const windowDays = Math.min(90, Math.max(7, Number(req.query.window) || 30));
    const rows = await aspectRows(business.id, windowDays * 2);
    const cause = aggregateCauses(rows, windowDays).find(c => c.aspect === req.params.aspect);
    if (!cause) return res.status(404).json({ error: 'Cause not found' });

    const seriesMap = new Map();
    for (const row of rows) {
      if (row.aspect !== cause.aspect || row.mood !== 'negative') continue;
      const bucket = String(row.review_date).slice(0, 7);
      seriesMap.set(bucket, (seriesMap.get(bucket) || 0) + 1);
    }
    const series = [...seriesMap.entries()]
      .map(([month, mentions]) => ({ month, mentions }))
      .sort((a, b) => a.month.localeCompare(b.month));

    const { rows: fixes } = await pool.query(
      'SELECT * FROM fixes WHERE business_id = $1 AND aspect = $2 ORDER BY created_at DESC',
      [business.id, cause.aspect]
    );

    res.json({ cause, series, fixes });
  } catch {
    res.status(500).json({ error: 'Failed to load cause' });
  }
});

// POST /businesses/:id/causes/:aspect/fixes — generate and cache 3 fixes
router.post('/businesses/:id/causes/:aspect/fixes', authenticate, async (req, res) => {
  try {
    const business = await businessFor(req.userId, req.params.id);
    if (!business) return res.status(403).json({ error: 'Not a member of this business' });

    const { rows: existing } = await pool.query(
      'SELECT * FROM fixes WHERE business_id = $1 AND aspect = $2 ORDER BY created_at DESC',
      [business.id, req.params.aspect]
    );
    if (existing.length) return res.json({ fixes: existing, cached: true });

    const rows = await aspectRows(business.id, 60);
    const cause = aggregateCauses(rows, 30).find(c => c.aspect === req.params.aspect);
    if (!cause) return res.status(404).json({ error: 'Cause not found' });

    const fixes = await generateFixes(cause, typeForIndustry(business.industry));
    const inserted = [];
    for (const fix of fixes) {
      const { rows: created } = await pool.query(
        `INSERT INTO fixes (business_id, aspect, title, detail, effort, cost, impact)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [business.id, cause.aspect, fix.title, fix.detail, fix.effort, fix.cost, fix.impact]
      );
      inserted.push(created[0]);
    }

    res.json({ fixes: inserted, cached: false });
  } catch (err) {
    console.error('Generate fixes error:', err);
    res.status(500).json({ error: 'Failed to generate fixes' });
  }
});

const fixStatusSchema = z.object({
  status: z.enum(['planned', 'doing', 'done']),
});

// PATCH /businesses/:id/fixes/:fixId — planned | doing | done
router.patch('/businesses/:id/fixes/:fixId', authenticate, async (req, res) => {
  try {
    const business = await businessFor(req.userId, req.params.id);
    if (!business) return res.status(403).json({ error: 'Not a member of this business' });

    const parsed = fixStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'status must be planned, doing or done' });
    }

    const { rows: existing } = await pool.query(
      'SELECT * FROM fixes WHERE id = $1 AND business_id = $2',
      [req.params.fixId, business.id]
    );
    if (!existing.length) return res.status(404).json({ error: 'Fix not found' });
    const fix = existing[0];

    let baseline = fix.baseline_mentions;
    if (parsed.data.status === 'done' && !baseline) {
      const { rows: count } = await pool.query(
        `SELECT COUNT(*) AS c FROM review_aspects ra
         JOIN reviews r ON r.id = ra.review_id
         WHERE ra.business_id = $1 AND ra.aspect = $2 AND ra.mood = 'negative'
           AND r.review_date >= date('now', '-30 days')`,
        [business.id, fix.aspect]
      );
      baseline = Number(count[0].c);
    }

    const { rows } = await pool.query(
      `UPDATE fixes SET
         status = $1,
         started_at = CASE WHEN $1 IN ('doing','done') AND started_at IS NULL THEN datetime('now') ELSE started_at END,
         done_at = CASE WHEN $1 = 'done' THEN datetime('now') ELSE done_at END,
         baseline_mentions = COALESCE($2, baseline_mentions)
       WHERE id = $3 AND business_id = $4
       RETURNING *`,
      [parsed.data.status, baseline, fix.id, business.id]
    );

    res.json({ fix: rows[0] });
  } catch {
    res.status(500).json({ error: 'Failed to update fix' });
  }
});

// GET /businesses/:id/fixes/:fixId/impact — before/after after 14 days
router.get('/businesses/:id/fixes/:fixId/impact', authenticate, async (req, res) => {
  try {
    const business = await businessFor(req.userId, req.params.id);
    if (!business) return res.status(403).json({ error: 'Not a member of this business' });

    const { rows } = await pool.query(
      'SELECT * FROM fixes WHERE id = $1 AND business_id = $2',
      [req.params.fixId, business.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Fix not found' });
    const fix = rows[0];
    if (fix.status !== 'done' || !fix.done_at) {
      return res.json({ status: 'not_started' });
    }

    const daysSince = Math.floor((Date.now() - Date.parse(String(fix.done_at))) / 86400000);
    if (daysSince < 14) return res.json({ status: 'not_enough_time', daysSince });

    const { rows: after } = await pool.query(
      `SELECT COUNT(*) AS c FROM review_aspects ra
       JOIN reviews r ON r.id = ra.review_id
       WHERE ra.business_id = $1 AND ra.aspect = $2 AND ra.mood = 'negative'
         AND r.review_date >= date('now', '-30 days')`,
      [business.id, fix.aspect]
    );

    const before = fix.baseline_mentions || 0;
    const afterCount = Number(after[0].c);
    const changePct = before === 0 ? (afterCount === 0 ? 0 : 100) : Math.round(((afterCount - before) / before) * 100);

    res.json({
      status: 'ready',
      daysSince,
      before,
      after: afterCount,
      changePct,
      verdict: afterCount < before ? 'improved' : afterCount === before ? 'unchanged' : 'worse',
    });
  } catch {
    res.status(500).json({ error: 'Failed to compute impact' });
  }
});

// GET /businesses/:id/home — "This Week" payload
router.get('/businesses/:id/home', authenticate, async (req, res) => {
  try {
    const business = await businessFor(req.userId, req.params.id);
    if (!business) return res.status(403).json({ error: 'Not a member of this business' });

    const rows = await aspectRows(business.id, 60);
    const causes = aggregateCauses(rows, 30);
    const { rows: counts } = await pool.query(
      `SELECT
         (SELECT COUNT(*) FROM reviews WHERE business_id = $1) AS reviews,
         (SELECT COUNT(*) FROM review_analyses WHERE business_id = $1 AND needs_reply = 1) AS needs_reply,
         (SELECT COUNT(*) FROM review_analyses WHERE business_id = $1 AND urgent = 1) AS urgent,
         (SELECT COUNT(*) FROM reviews r LEFT JOIN review_analyses ra ON ra.review_id = r.id
          WHERE r.business_id = $1 AND ra.review_id IS NULL) AS pending`,
      [business.id]
    );

    const { rows: ratings } = await pool.query(
      `SELECT
         (SELECT AVG(star_rating) FROM reviews WHERE business_id = $1 AND review_date >= date('now', '-30 days')) AS current,
         (SELECT AVG(star_rating) FROM reviews WHERE business_id = $1
          AND review_date >= date('now', '-60 days') AND review_date < date('now', '-30 days')) AS previous`,
      [business.id]
    );

    const { rows: positive } = await pool.query(
      `SELECT ra.evidence, r.review_date FROM review_aspects ra
       JOIN reviews r ON r.id = ra.review_id
       WHERE ra.business_id = $1 AND ra.mood = 'positive'
       ORDER BY r.review_date DESC LIMIT 1`,
      [business.id]
    );

    const current = ratings[0]?.current != null ? Math.round(ratings[0].current * 10) / 10 : null;
    const previous = ratings[0]?.previous != null ? Math.round(ratings[0].previous * 10) / 10 : null;

    res.json({
      business: { id: business.id, name: business.name, type: typeForIndustry(business.industry) },
      reviews: Number(counts[0].reviews),
      pendingAnalysis: Number(counts[0].pending),
      needsReply: Number(counts[0].needs_reply),
      urgent: Number(counts[0].urgent),
      rating: {
        current,
        previous,
        delta: current != null && previous != null ? Math.round((current - previous) * 10) / 10 : null,
      },
      headline: headlineFor(causes[0]),
      causes: causes.slice(0, 3),
      positiveHighlight: positive[0]?.evidence || null,
    });
  } catch (err) {
    console.error('Home error:', err);
    res.status(500).json({ error: 'Failed to load home' });
  }
});

// GET /businesses/:id/usage — monthly AI usage against free quotas
router.get('/businesses/:id/usage', authenticate, async (req, res) => {
  try {
    const business = await businessFor(req.userId, req.params.id);
    if (!business) return res.status(403).json({ error: 'Not a member of this business' });
    const { month, used } = await usageThisMonth(business.id);
    const { rows } = await pool.query(
      'SELECT replies_drafted FROM usage WHERE business_id = $1 AND month = $2',
      [business.id, month]
    );
    res.json({
      month,
      reviewsAnalyzed: used,
      repliesDrafted: rows[0]?.replies_drafted || 0,
      limits: { reviewsAnalyzed: FREE_MONTHLY_ANALYSES, repliesDrafted: FREE_MONTHLY_REPLIES },
    });
  } catch {
    res.status(500).json({ error: 'Failed to load usage' });
  }
});

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// POST /businesses/:id/digest/preview — weekly digest HTML (numbers from code)
router.post('/businesses/:id/digest/preview', authenticate, async (req, res) => {
  try {
    const business = await businessFor(req.userId, req.params.id);
    if (!business) return res.status(403).json({ error: 'Not a member of this business' });

    const rows = await aspectRows(business.id, 60);
    const causes = aggregateCauses(rows, 30);
    const { rows: counts } = await pool.query(
      `SELECT
         (SELECT COUNT(*) FROM reviews WHERE business_id = $1 AND review_date >= date('now', '-7 days')) AS new_reviews,
         (SELECT COUNT(*) FROM review_analyses WHERE business_id = $1 AND needs_reply = 1) AS needs_reply,
         (SELECT AVG(star_rating) FROM reviews WHERE business_id = $1 AND review_date >= date('now', '-30 days')) AS rating`,
      [business.id]
    );
    const newReviews = Number(counts[0].new_reviews);
    const needsReply = Number(counts[0].needs_reply);
    const rating = counts[0].rating != null ? Math.round(Number(counts[0].rating) * 10) / 10 : null;
    const headline = headlineFor(causes[0]);
    const topShort = causes[0] ? causes[0].title : 'all quiet';
    const subject = `Your week at ${business.name}: ${newReviews} new reviews, ${topShort}`;

    const causeHtml = causes.slice(0, 3).map(cause => `
      <div style="margin:0 0 14px;padding:14px 16px;border:1px solid #e7e0d4;border-radius:12px;background:#ffffff">
        <div style="font-weight:700;color:#1c1917">${escapeHtml(cause.title)}</div>
        <div style="font-size:13px;color:#6f675b;margin:3px 0 8px">${cause.mentions} unhappy reviews this month</div>
        ${cause.quotes[0] ? `<div style="font-style:italic;color:#44403c">&ldquo;${escapeHtml(cause.quotes[0])}&rdquo;</div>` : ''}
      </div>`).join('');

    const html = `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#faf7f2">
      <h2 style="color:#1c1917;margin:0 0 6px">Your week at ${escapeHtml(business.name)}</h2>
      <p style="color:#44403c;font-size:16px;line-height:1.5;margin:0 0 16px">${escapeHtml(headline)}</p>
      <p style="color:#6f675b;font-size:14px;margin:0 0 18px">${newReviews} new reviews · average rating ${rating ?? '—'} · ${needsReply} need a reply</p>
      ${causeHtml || '<p style="color:#44403c">No strong complaints this month — nice work.</p>'}
      <p style="color:#6f675b;font-size:13px;margin-top:18px">Open ReviewIQ → Causes for fixes and drafted replies.</p>
      <p style="color:#a39a8a;font-size:12px;margin-top:20px">Generated by ReviewIQ</p>
    </div>`;

    res.json({ subject, html, headline, causes: causes.slice(0, 3), newReviews, needsReply, rating });
  } catch (err) {
    console.error('Digest preview error:', err);
    res.status(500).json({ error: 'Failed to build digest preview' });
  }
});

// --- Persistent replies ----------------------------------------------------
// Drafts are stored server-side so they survive refreshes (unlike the old
// in-memory AutoResponder queue). AI drafts when a key exists, calm templates
// otherwise — never a blank screen.

const FREE_MONTHLY_REPLIES = 20;

function firstName(author) {
  const first = String(author || '').trim().split(/\s+/)[0];
  return first && !/^(a|an|the)$/i.test(first) ? first : null;
}

function replyTemplate(tone, review, businessName) {
  const name = firstName(review.author_name);
  const hey = name ? `${name}, thank you for telling us.` : 'Thank you for telling us.';
  const negative = (review.star_rating || 5) <= 2;
  if (tone === 'Short') {
    return negative
      ? `${hey} We are sorry about your experience and are fixing it now. Please contact us directly so we can help. — ${businessName}`
      : `Thank you! We are glad you enjoyed it and hope to see you again. — ${businessName}`;
  }
  if (tone === 'Friendly') {
    return negative
      ? `${hey} We are really sorry things fell short. The team is looking into it today, and we would love the chance to make it right — please message us directly. — ${businessName}`
      : `${hey} Your kind words made our day. We hope to welcome you back soon! — ${businessName}`;
  }
  if (tone === 'Apologetic') {
    return negative
      ? `${hey} We sincerely apologize — that is not the experience we want for anyone. We have raised this with the team and would like to hear more directly if you are willing. — ${businessName}`
      : `Thank you so much — we are grateful for your kind words and will share them with the team. — ${businessName}`;
  }
  return negative
    ? `${hey} We are sorry your visit did not meet expectations. We have reviewed what happened and are addressing it. Please contact us directly so we can help. — ${businessName}`
    : `${hey} We appreciate your feedback and are glad you enjoyed your visit. We look forward to seeing you again. — ${businessName}`;
}

async function draftReplyVariants(review, businessName, tone) {
  const primary = tone || 'Professional';
  const tones = [...new Set([primary, primary === 'Professional' ? 'Friendly' : 'Professional'])].slice(0, 2);
  const variants = [];
  for (const t of tones) {
    let text = null;
    try {
      const prompt = `Write a ${t} reply (under 90 words) to this customer review for ${businessName}. Reply in the review's language. Acknowledge the specific complaint with no excuses, no refund promises, and no mention of AI. For negative reviews, offer direct contact. Review: "${review.raw_text}"`;
      text = (await callGemini(prompt, 'You are an expert customer success agent.'))?.trim() || null;
    } catch { /* fall through to template */ }
    variants.push({ tone: t, text: (text || replyTemplate(t, review, businessName)).slice(0, 600) });
  }
  return variants;
}

const replyDraftSchema = z.object({ tone: z.string().max(50).optional() });
const replyPatchSchema = z.object({
  responseText: z.string().max(2000).optional(),
  status: z.enum(['draft', 'approved', 'sent']).optional(),
});

// POST /reviews/:id/replies — generate and store two variants
router.post('/reviews/:id/replies', authenticate, validateBody(replyDraftSchema), async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT r.*, b.name AS business_name, b.id AS business_id
       FROM reviews r JOIN businesses b ON b.id = r.business_id
       JOIN business_members bm ON bm.business_id = b.id
       WHERE r.id = $1 AND bm.user_id = $2`,
      [req.params.id, req.userId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Review not found' });
    const review = rows[0];

    const { month, used } = await usageThisMonth(review.business_id);
    if (used >= FREE_MONTHLY_REPLIES) {
      return res.status(429).json({ error: 'Monthly reply limit reached.', code: 'quota_reached', limit: FREE_MONTHLY_REPLIES, used, month });
    }

    const variants = await draftReplyVariants(review, review.business_name, req.body?.tone);
    const replies = [];
    for (const variant of variants) {
      const { rows: created } = await pool.query(
        `INSERT INTO responses (review_id, business_id, response_text, tone, status)
         VALUES ($1, $2, $3, $4, 'draft') RETURNING *`,
        [review.id, review.business_id, variant.text, variant.tone]
      );
      replies.push(created[0]);
    }

    await pool.query(
      `INSERT INTO usage (business_id, month, replies_drafted) VALUES ($1, $2, $3)
       ON CONFLICT (business_id, month) DO UPDATE SET
         replies_drafted = usage.replies_drafted + excluded.replies_drafted`,
      [review.business_id, month, replies.length]
    );
    res.json({ replies });
  } catch (err) {
    console.error('Draft replies error:', err);
    res.status(500).json({ error: 'Failed to draft replies' });
  }
});

// GET /businesses/:id/replies — saved drafts with their review
router.get('/businesses/:id/replies', authenticate, async (req, res) => {
  try {
    const business = await businessFor(req.userId, req.params.id);
    if (!business) return res.status(403).json({ error: 'Not a member of this business' });

    const { rows } = await pool.query(
      `SELECT resp.*, r.raw_text, r.star_rating, r.author_name, r.source, r.review_date
       FROM responses resp JOIN reviews r ON r.id = resp.review_id
       WHERE resp.business_id = $1
       ORDER BY resp.created_at DESC LIMIT 100`,
      [business.id]
    );
    res.json({ replies: rows });
  } catch {
    res.status(500).json({ error: 'Failed to load replies' });
  }
});

// PATCH /replies/:id — edit text and/or status (draft | approved | sent)
router.patch('/replies/:id', authenticate, validateBody(replyPatchSchema), async (req, res) => {
  try {
    const { rows: existing } = await pool.query(
      `SELECT resp.id FROM responses resp
       JOIN business_members bm ON bm.business_id = resp.business_id
       WHERE resp.id = $1 AND bm.user_id = $2`,
      [req.params.id, req.userId]
    );
    if (!existing.length) return res.status(404).json({ error: 'Reply not found' });

    const { rows } = await pool.query(
      `UPDATE responses SET
         response_text = COALESCE($1, response_text),
         status = COALESCE($2, status)
       WHERE id = $3 RETURNING *`,
      [req.body?.responseText, req.body?.status, req.params.id]
    );
    res.json({ reply: rows[0] });
  } catch {
    res.status(500).json({ error: 'Failed to update reply' });
  }
});


export default router;
