import { Router } from 'express';
import { authenticate } from './auth.js';
import { pool } from '../db.js';
import { validateBody } from '../middleware/validate.js';
import { schemas } from '../schemas.js';

const router = Router();

// Get alert config
router.get('/config', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT ac.* FROM alert_config ac
       JOIN business_members bm ON ac.business_id = bm.business_id
       WHERE bm.user_id = $1`,
      [req.userId]
    );
    // Never expose webhook URL fully
    const safe = rows.map(r => ({
      ...r,
      webhook_url: r.webhook_url ? '••••' + r.webhook_url.slice(-8) : null,
    }));
    res.json({ config: safe[0] || null });
  } catch {
    res.status(500).json({ error: 'Failed to get alert config' });
  }
});

// Save alert config
router.post('/config', authenticate, validateBody(schemas.alertConfig), async (req, res) => {
  try {
    const { businessId, enabled, thresholdScore, webhookUrl, emailTo } = req.body;
    if (!businessId) return res.status(400).json({ error: 'businessId is required' });

    const { rows: member } = await pool.query(
      'SELECT role FROM business_members WHERE business_id = $1 AND user_id = $2',
      [businessId, req.userId]
    );
    if (!member.length || !['owner', 'admin'].includes(member[0].role)) {
      return res.status(403).json({ error: 'Only owners/admins can configure alerts' });
    }

    await pool.query(
      `INSERT INTO alert_config (business_id, enabled, threshold_score, webhook_url, email_to)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT(business_id) DO UPDATE SET
         enabled = excluded.enabled, threshold_score = excluded.threshold_score,
         -- GET masks the URL, so the edit form submits nothing; keep the stored one
         webhook_url = COALESCE(excluded.webhook_url, alert_config.webhook_url),
         email_to = excluded.email_to,
         updated_at = datetime('now')`,
      [businessId, enabled ? 1 : 0, thresholdScore ?? 30, webhookUrl || null, emailTo || null]
    );

    res.json({ message: 'Alert config saved' });
  } catch (err) {
    console.error('Alert config error:', err);
    res.status(500).json({ error: 'Failed to save alert config' });
  }
});

export default router;
