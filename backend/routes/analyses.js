import { Router } from 'express';
import { pool } from '../db.js';
import { validateBody } from '../middleware/validate.js';
import { schemas } from '../schemas.js';
import { authenticate } from './auth.js';
import { checkAlert } from '../services/alertService.js';

const router = Router();

// Active business: X-Business-Id header when the client selected one,
// otherwise the user's first business (single-business MVP default).
async function getBusinessId(req) {
  const wanted = req.get('x-business-id');
  if (wanted) {
    const member = await pool.query(
      'SELECT business_id FROM business_members WHERE user_id = $1 AND business_id = $2',
      [req.userId, wanted]
    );
    return member.rows[0]?.business_id || null;
  }
  const result = await pool.query(
    'SELECT business_id FROM business_members WHERE user_id = $1 ORDER BY created_at LIMIT 1',
    [req.userId]
  );
  return result.rows[0]?.business_id;
}

// DB has CHECK (sentiment_label IN ('positive','neutral','negative')) and
// CHECK (sentiment_score BETWEEN 0 AND 100) — AI output isn't trusted to comply,
// so normalize at this boundary or one off-label response kills the whole insert
function normalizeAnalysis(a = {}) {
  const label = String(a.sentimentLabel || 'neutral').trim().toLowerCase();
  const parsedScore = Number(a.sentimentScore);
  // A genuine 0 (furious) must survive; `Number(x) || 50` used to turn it into 50.
  const score = Number.isFinite(parsedScore)
    ? Math.max(0, Math.min(100, Math.round(parsedScore)))
    : 50;
  return {
    sentimentLabel: ['positive', 'neutral', 'negative'].includes(label) ? label : 'neutral',
    sentimentScore: score,
    themes: Array.isArray(a.themes) ? a.themes : [],
    emotions: Array.isArray(a.emotions) ? a.emotions : [],
  };
}

function mapRow(a) {
  return {
    id: a.id,
    reviewId: a.review_id,
    sentimentScore: a.sentiment_score,
    sentimentLabel: a.sentiment_label,
    // themes/emotions are TEXT in SQLite — stored via JSON.stringify, must parse back
    themes: JSON.parse(a.themes || '[]'),
    emotions: JSON.parse(a.emotions || '[]'),
    createdAt: a.created_at
  };
}

// Get all analyses for business
router.get('/', authenticate, async (req, res) => {
  try {
    const businessId = await getBusinessId(req);
    if (!businessId) return res.status(400).json({ error: 'No business found' });

    const result = await pool.query(
      `SELECT id, review_id, sentiment_score, sentiment_label, themes, emotions, created_at
       FROM ai_analyses WHERE business_id = $1
       ORDER BY created_at DESC`,
      [businessId]
    );

    res.json({ analyses: result.rows.map(mapRow) });
  } catch {
    res.status(500).json({ error: 'Failed to fetch analyses' });
  }
});

// Add/update analysis
router.post('/', authenticate, validateBody(schemas.analysis), async (req, res) => {
  try {
    const businessId = await getBusinessId(req);
    if (!businessId) return res.status(400).json({ error: 'No business found' });

    const norm = normalizeAnalysis(req.body);

    // INSERT..SELECT gated on ownership — review_id is globally UNIQUE, so an
    // unguarded upsert let any user overwrite another tenant's analysis
    const result = await pool.query(
      `INSERT INTO ai_analyses (review_id, business_id, sentiment_score, sentiment_label, themes, emotions)
       SELECT $1, $2, $3, $4, $5, $6
       WHERE EXISTS (SELECT 1 FROM reviews WHERE id = $1 AND business_id = $2)
       ON CONFLICT (review_id) DO UPDATE SET
         sentiment_score = excluded.sentiment_score,
         sentiment_label = excluded.sentiment_label,
         themes = excluded.themes,
         emotions = excluded.emotions
       RETURNING id, review_id, sentiment_score, sentiment_label, themes, emotions, created_at`,
      [req.body.reviewId, businessId, norm.sentimentScore, norm.sentimentLabel,
       JSON.stringify(norm.themes), JSON.stringify(norm.emotions)]
    );

    if (!result.rows.length) {
      return res.status(404).json({ error: 'Review not found in your business' });
    }

    const analysis = result.rows[0];

    // ponytail: fire-and-forget alert check — don't block the response
    checkAlert(businessId, {
      review_id: req.body.reviewId,
      sentiment_score: norm.sentimentScore,
      sentiment_label: norm.sentimentLabel,
    }).catch(() => {});

    res.json({ analysis: mapRow(analysis) });
  } catch (err) {
    console.error('Add analysis error:', err);
    res.status(500).json({ error: 'Failed to add analysis' });
  }
});

// Bulk add analyses
router.post('/bulk', authenticate, validateBody(schemas.analysesBulk), async (req, res) => {
  try {
    const businessId = await getBusinessId(req);
    if (!businessId) return res.status(400).json({ error: 'No business found' });

    const { analyses } = req.body;
    if (!Array.isArray(analyses)) return res.status(400).json({ error: 'Analyses array required' });

    // Only keep analyses for reviews this business actually owns
    const owned = await pool.query('SELECT id FROM reviews WHERE business_id = $1', [businessId]);
    const ownedIds = new Set(owned.rows.map(r => r.id));

    const values = [];
    const placeholders = [];

    analyses.filter(a => ownedIds.has(a.reviewId)).forEach((a, i) => {
      const idx = i * 6;
      placeholders.push(`($${idx+1}, $${idx+2}, $${idx+3}, $${idx+4}, $${idx+5}, $${idx+6})`);
      const norm = normalizeAnalysis(a);
      values.push(
        a.reviewId,
        businessId,
        norm.sentimentScore,
        norm.sentimentLabel,
        JSON.stringify(norm.themes),
        JSON.stringify(norm.emotions)
      );
    });

    if (!placeholders.length) return res.json({ count: 0 });

    const result = await pool.query(
      `INSERT INTO ai_analyses (review_id, business_id, sentiment_score, sentiment_label, themes, emotions)
       VALUES ${placeholders.join(', ')}
       ON CONFLICT (review_id) DO UPDATE SET
         sentiment_score = excluded.sentiment_score,
         sentiment_label = excluded.sentiment_label,
         themes = excluded.themes,
         emotions = excluded.emotions`,
      values
    );

    res.json({ count: result.rowCount });
  } catch {
    res.status(500).json({ error: 'Failed to bulk add analyses' });
  }
});

export default router;
