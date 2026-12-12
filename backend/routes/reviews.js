import { Router } from 'express';
import { pool } from '../db.js';
import { validateBody } from '../middleware/validate.js';
import { schemas } from '../schemas.js';
import { authenticate } from './auth.js';

const router = Router();

// Get user's business ID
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

// Get all reviews for user's business
router.get('/', authenticate, async (req, res) => {
  try {
    const businessId = await getBusinessId(req);
    if (!businessId) return res.status(400).json({ error: 'No business found' });

    const result = await pool.query(
      `SELECT id, raw_text, source, author_name, star_rating, review_date, created_at, is_sample
       FROM reviews WHERE business_id = $1
       ORDER BY created_at DESC`,
      [businessId]
    );

    // Map to frontend format
    const reviews = result.rows.map(r => ({
      id: r.id,
      rawText: r.raw_text,
      source: r.source,
      authorName: r.author_name,
      starRating: r.star_rating,
      reviewDate: r.review_date,
      createdAt: r.created_at,
      isSample: !!r.is_sample
    }));

    res.json({ reviews });
  } catch {
    res.status(500).json({ error: 'Failed to fetch reviews' });
  }
});

// Add reviews (bulk)
router.post('/', authenticate, validateBody(schemas.reviewsPost), async (req, res) => {
  try {
    const businessId = await getBusinessId(req);
    if (!businessId) return res.status(400).json({ error: 'No business found' });

    const { reviews } = req.body;
    if (!Array.isArray(reviews) || reviews.length === 0) {
      return res.status(400).json({ error: 'Reviews array is required' });
    }

    // ponytail: per-row sanitize — DB CHECK constraints would otherwise abort the
    // whole multi-row INSERT because a single bad review 500'd the user's batch
    // ponytail: no batch-size cap — better-sqlite3 allows 32766 params (~5400 rows); chunk if you ever import more
    const clean = reviews
      .map(r => ({
        rawText: String(r.rawText || r.raw_text || '').trim(),
        source: r.source || 'manual',
        authorName: r.authorName || r.author_name || null,
        starRating: Number(r.starRating || r.star_rating) || null,
        reviewDate: r.reviewDate || r.review_date || new Date().toISOString().split('T')[0],
      }))
      .filter(r => r.rawText.length > 0)
      .map(r => ({ ...r, starRating: r.starRating >= 1 && r.starRating <= 5 ? Math.round(r.starRating) : null }));

    if (clean.length === 0) {
      return res.status(400).json({ error: 'No valid reviews (rawText required)' });
    }

    const values = [];
    const placeholders = [];

    clean.forEach((r, i) => {
      const idx = i * 6;
      placeholders.push(`($${idx+1}, $${idx+2}, $${idx+3}, $${idx+4}, $${idx+5}, $${idx+6})`);
      values.push(businessId, r.rawText, r.source, r.authorName, r.starRating, r.reviewDate);
    });

    const result = await pool.query(
      `INSERT INTO reviews (business_id, raw_text, source, author_name, star_rating, review_date)
       VALUES ${placeholders.join(', ')}
       RETURNING id, raw_text, source, author_name, star_rating, review_date, created_at`,
      values
    );

    const inserted = result.rows.map(r => ({
      id: r.id,
      rawText: r.raw_text,
      source: r.source,
      authorName: r.author_name,
      starRating: r.star_rating,
      reviewDate: r.review_date,
      createdAt: r.created_at
    }));

    res.json({ reviews: inserted });
  } catch (err) {
    console.error('Add reviews error:', err);
    res.status(500).json({ error: 'Failed to add reviews' });
  }
});

// Delete a review
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const businessId = await getBusinessId(req);
    if (!businessId) return res.status(400).json({ error: 'No business found' });
    await pool.query(
      'DELETE FROM reviews WHERE id = $1 AND business_id = $2',
      [req.params.id, businessId]
    );
    res.json({ message: 'Deleted' });
  } catch {
    res.status(500).json({ error: 'Failed to delete review' });
  }
});

// Delete all reviews for business
router.delete('/', authenticate, async (req, res) => {
  try {
    const businessId = await getBusinessId(req);
    if (!businessId) return res.status(400).json({ error: 'No business found' });
    await pool.query('DELETE FROM reviews WHERE business_id = $1', [businessId]);
    await pool.query('DELETE FROM ai_analyses WHERE business_id = $1', [businessId]);
    await pool.query('DELETE FROM responses WHERE business_id = $1', [businessId]);
    // Derived data without a review FK — "delete all data" must not leave chat text behind.
    await pool.query('DELETE FROM chat_history WHERE business_id = $1', [businessId]);
    await pool.query('DELETE FROM notifications WHERE business_id = $1', [businessId]);
    res.json({ message: 'All data deleted' });
  } catch {
    res.status(500).json({ error: 'Failed to delete data' });
  }
});

export default router;
