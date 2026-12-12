import { Router } from 'express';
import { authenticate } from './auth.js';
import { pool } from '../db.js';
import { validateBody } from '../middleware/validate.js';
import { schemas } from '../schemas.js';
import { syncBusiness } from '../services/reviewSync.js';
import { encrypt } from '../services/crypto.js';

const router = Router();

// Get sync config for current user's business
router.get('/config', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT sc.* FROM sync_config sc
       JOIN business_members bm ON sc.business_id = bm.business_id
       WHERE bm.user_id = $1`,
      [req.userId]
    );
    // Never expose API key to frontend
    const safe = rows.map(({ api_key: _, ...rest }) => rest);
    res.json({ configs: safe });
  } catch {
    res.status(500).json({ error: 'Failed to get sync config' });
  }
});

// Create or update sync config
router.post('/config', authenticate, validateBody(schemas.syncConfig), async (req, res) => {
  try {
    const { businessId, platform, apiKey, externalId, syncIntervalMinutes } = req.body;
    if (!businessId || !platform || !apiKey || !externalId) {
      return res.status(400).json({ error: 'businessId, platform, apiKey, and externalId are required' });
    }
    if (!['google', 'yelp'].includes(platform)) {
      return res.status(400).json({ error: 'Platform must be google or yelp' });
    }

    // Verify user owns this business
    const { rows: member } = await pool.query(
      'SELECT role FROM business_members WHERE business_id = $1 AND user_id = $2',
      [businessId, req.userId]
    );
    if (!member.length || !['owner', 'admin'].includes(member[0].role)) {
      return res.status(403).json({ error: 'Only owners/admins can configure sync' });
    }

    await pool.query(
      `INSERT INTO sync_config (business_id, platform, api_key, external_id, sync_interval_minutes)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT(business_id) DO UPDATE SET
         platform = excluded.platform, api_key = excluded.api_key, external_id = excluded.external_id,
         sync_interval_minutes = excluded.sync_interval_minutes, enabled = 1, updated_at = datetime('now')`,
      [businessId, platform, encrypt(apiKey), externalId, syncIntervalMinutes || 360]
    );

    res.json({ message: 'Sync configured' });
  } catch (err) {
    console.error('Sync config error:', err);
    res.status(500).json({ error: 'Failed to save sync config' });
  }
});

// Toggle sync enabled/disabled
router.put('/config/:businessId/toggle', authenticate, async (req, res) => {
  try {
    const { rows: member } = await pool.query(
      'SELECT role FROM business_members WHERE business_id = $1 AND user_id = $2',
      [req.params.businessId, req.userId]
    );
    if (!member.length || !['owner', 'admin'].includes(member[0].role)) {
      return res.status(403).json({ error: 'Only owners/admins can toggle sync' });
    }

    await pool.query(
      `UPDATE sync_config SET enabled = NOT enabled, updated_at = datetime('now')
       WHERE business_id = $1`,
      [req.params.businessId]
    );
    res.json({ message: 'Sync toggled' });
  } catch {
    res.status(500).json({ error: 'Failed to toggle sync' });
  }
});

// Delete sync config
router.delete('/config/:businessId', authenticate, async (req, res) => {
  try {
    const { rows: member } = await pool.query(
      'SELECT role FROM business_members WHERE business_id = $1 AND user_id = $2',
      [req.params.businessId, req.userId]
    );
    if (!member.length || member[0].role !== 'owner') {
      return res.status(403).json({ error: 'Only owners can delete sync config' });
    }

    await pool.query('DELETE FROM sync_config WHERE business_id = $1', [req.params.businessId]);
    res.json({ message: 'Sync config deleted' });
  } catch {
    res.status(500).json({ error: 'Failed to delete sync config' });
  }
});

// Trigger manual sync for a specific business (must be a member)
router.post('/trigger', authenticate, async (req, res) => {
  try {
    const { businessId } = req.body;
    if (!businessId) {
      return res.status(400).json({ error: 'businessId is required' });
    }

    const { rows: member } = await pool.query(
      'SELECT role FROM business_members WHERE business_id = $1 AND user_id = $2',
      [businessId, req.userId]
    );
    if (!member.length) {
      return res.status(403).json({ error: 'Not a member of this business' });
    }

    const result = await syncBusiness(businessId);
    res.json(result);
  } catch (err) {
    console.error('Manual sync error:', err);
    res.status(500).json({ error: 'Sync failed: ' + err.message });
  }
});

export default router;
