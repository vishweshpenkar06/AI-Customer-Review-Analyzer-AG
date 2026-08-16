import { Router } from 'express';
import { pool } from '../db.js';
import { authenticate } from './auth.js';
import { checkAlert } from '../services/alertService.js';

const router = Router();

async function getBusinessId(userId) {
  const result = await pool.query(
    'SELECT business_id FROM business_members WHERE user_id = $1 LIMIT 1',
    [userId]
  );
  return result.rows[0]?.business_id;
}

// Get all analyses for business
router.get('/', authenticate, async (req, res) => {
  try {
    const businessId = await getBusinessId(req.userId);
    if (!businessId) return res.status(400).json({ error: 'No business found' });

    const result = await pool.query(
      `SELECT id, review_id, sentiment_score, sentiment_label, themes, emotions, created_at
       FROM ai_analyses WHERE business_id = $1
       ORDER BY created_at DESC`,
      [businessId]
    );

    const analyses = result.rows.map(a => ({
      id: a.id,
      reviewId: a.review_id,
      sentimentScore: a.sentiment_score,
      sentimentLabel: a.sentiment_label,
      themes: a.themes,
      emotions: a.emotions,
      createdAt: a.created_at
    }));

    res.json({ analyses });
  } catch {
    res.status(500).json({ error: 'Failed to fetch analyses' });
  }
});

// Add/update analysis
router.post('/', authenticate, async (req, res) => {
  try {
    const businessId = await getBusinessId(req.userId);
    if (!businessId) return res.status(400).json({ error: 'No business found' });

    const { reviewId, sentimentScore, sentimentLabel, themes, emotions } = req.body;

    // Upsert analysis
    const result = await pool.query(
      `INSERT INTO ai_analyses (review_id, business_id, sentiment_score, sentiment_label, themes, emotions)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (review_id) DO UPDATE SET
         sentiment_score = EXCLUDED.sentiment_score,
         sentiment_label = EXCLUDED.sentiment_label,
         themes = EXCLUDED.themes,
         emotions = EXCLUDED.emotions
       RETURNING id, review_id, sentiment_score, sentiment_label, themes, emotions, created_at`,
      [reviewId, businessId, sentimentScore, sentimentLabel, JSON.stringify(themes), JSON.stringify(emotions)]
    );

    const analysis = result.rows[0];

    // ponytail: fire-and-forget alert check — don't block the response
    checkAlert(businessId, {
      review_id: reviewId,
      sentiment_score: sentimentScore,
      sentiment_label: sentimentLabel,
    }).catch(() => {});

    res.json({
      analysis: {
        id: analysis.id,
        reviewId: analysis.review_id,
        sentimentScore: analysis.sentiment_score,
        sentimentLabel: analysis.sentiment_label,
        themes: analysis.themes,
        emotions: analysis.emotions,
        createdAt: analysis.created_at
      }
    });
  } catch (err) {
    console.error('Add analysis error:', err);
    res.status(500).json({ error: 'Failed to add analysis' });
  }
});

// Bulk add analyses
router.post('/bulk', authenticate, async (req, res) => {
  try {
    const businessId = await getBusinessId(req.userId);
    if (!businessId) return res.status(400).json({ error: 'No business found' });

    const { analyses } = req.body;
    if (!Array.isArray(analyses)) return res.status(400).json({ error: 'Analyses array required' });

    const values = [];
    const placeholders = [];
    
    analyses.forEach((a, i) => {
      const idx = i * 6;
      placeholders.push(`($${idx+1}, $${idx+2}, $${idx+3}, $${idx+4}, $${idx+5}, $${idx+6})`);
      values.push(
        a.reviewId,
        businessId,
        a.sentimentScore || 50,
        a.sentimentLabel || 'neutral',
        JSON.stringify(a.themes || []),
        JSON.stringify(a.emotions || [])
      );
    });

    const result = await pool.query(
      `INSERT INTO ai_analyses (review_id, business_id, sentiment_score, sentiment_label, themes, emotions)
       VALUES ${placeholders.join(', ')}
       ON CONFLICT (review_id) DO UPDATE SET
         sentiment_score = EXCLUDED.sentiment_score,
         sentiment_label = EXCLUDED.sentiment_label,
         themes = EXCLUDED.themes,
         emotions = EXCLUDED.emotions
       RETURNING id, review_id, sentiment_score, sentiment_label, themes, emotions`,
      values
    );

    res.json({ count: result.rowCount });
  } catch {
    res.status(500).json({ error: 'Failed to bulk add analyses' });
  }
});

// Add unique constraint for upsert to work
// Run this manually: ALTER TABLE ai_analyses ADD CONSTRAINT unique_review_id UNIQUE (review_id);

export default router;
