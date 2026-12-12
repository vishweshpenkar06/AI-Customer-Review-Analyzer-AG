import { Router } from 'express';
import { pool } from '../db.js';
import { authenticate } from './auth.js';
import { validateBody } from '../middleware/validate.js';
import { schemas } from '../schemas.js';

const router = Router();

const TYPES = new Set(['general', 'bug', 'idea', 'confusing']);

// In-app feedback. Never log the message (it may contain personal data).
router.post('/', authenticate, validateBody(schemas.feedback), async (req, res) => {
  try {
    const message = String(req.body?.message || '').trim();
    if (!message) return res.status(400).json({ error: 'Feedback message is required' });
    if (message.length > 2000) {
      return res.status(400).json({ error: 'Feedback must be 2000 characters or less' });
    }

    const type = TYPES.has(req.body?.type) ? req.body.type : 'general';
    const contact = req.body?.contact ? String(req.body.contact).trim().slice(0, 255) : null;

    const { rows } = await pool.query(
      `SELECT business_id FROM business_members WHERE user_id = $1 ORDER BY created_at LIMIT 1`,
      [req.userId]
    );

    await pool.query(
      `INSERT INTO feedback (user_id, business_id, type, message, contact)
       VALUES ($1, $2, $3, $4, $5)`,
      [req.userId, rows[0]?.business_id || null, type, message, contact]
    );

    res.json({ message: 'Thanks — feedback saved.' });
  } catch {
    res.status(500).json({ error: 'Failed to save feedback' });
  }
});

export default router;
