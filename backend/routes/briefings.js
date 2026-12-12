import { Router } from 'express';
import { authenticate } from './auth.js';
import { pool } from '../db.js';
import { validateBody } from '../middleware/validate.js';
import { schemas } from '../schemas.js';
import { runBriefings } from '../services/briefingService.js';

const router = Router();

// Get briefing config for current user's business
router.get('/config', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT bc.* FROM briefing_config bc
       JOIN business_members bm ON bc.business_id = bm.business_id
       WHERE bm.user_id = $1`,
      [req.userId]
    );
    res.json({ config: rows[0] || null });
  } catch {
    res.status(500).json({ error: 'Failed to get briefing config' });
  }
});

// Save briefing config
router.post('/config', authenticate, validateBody(schemas.briefingConfig), async (req, res) => {
  try {
    const { businessId, enabled, frequency, timeOfDay, dayOfWeek, emailTo } = req.body;
    if (!businessId) return res.status(400).json({ error: 'businessId is required' });

    const { rows: member } = await pool.query(
      'SELECT role FROM business_members WHERE business_id = $1 AND user_id = $2',
      [businessId, req.userId]
    );
    if (!member.length || !['owner', 'admin'].includes(member[0].role)) {
      return res.status(403).json({ error: 'Only owners/admins can configure briefings' });
    }

    await pool.query(
      `INSERT INTO briefing_config (business_id, enabled, frequency, time_of_day, day_of_week, email_to)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT(business_id) DO UPDATE SET
         enabled = excluded.enabled, frequency = excluded.frequency, time_of_day = excluded.time_of_day,
         day_of_week = excluded.day_of_week, email_to = excluded.email_to,
         updated_at = datetime('now')`,
      [businessId, enabled ? 1 : 0, frequency || 'daily', timeOfDay || '09:00', dayOfWeek ?? 1, emailTo || null]
    );

    res.json({ message: 'Briefing config saved' });
  } catch (err) {
    console.error('Briefing config error:', err);
    res.status(500).json({ error: 'Failed to save briefing config' });
  }
});

// Manual trigger — generate and send briefing now
router.post('/trigger', authenticate, async (req, res) => {
  try {
    const { businessId } = req.body;
    if (!businessId) return res.status(400).json({ error: 'businessId is required' });

    const { rows: member } = await pool.query(
      'SELECT role FROM business_members WHERE business_id = $1 AND user_id = $2',
      [businessId, req.userId]
    );
    if (!member.length) return res.status(403).json({ error: 'Not a member' });

    // ponytail: scoped to the caller's business — runBriefings() unscoped would run every tenant's briefing and leak their emails
    const results = await runBriefings(businessId);
    res.json({ results });
  } catch (err) {
    res.status(500).json({ error: 'Briefing trigger failed: ' + err.message });
  }
});

export default router;
