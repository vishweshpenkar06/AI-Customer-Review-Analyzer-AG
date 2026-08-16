import { Router } from 'express';
import { authenticate } from './auth.js';
import { pool } from '../db.js';
import { syncBusiness, syncAll } from '../services/reviewSync.js';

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
router.post('/config', authenticate, async (req, res) => {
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
         platform = $2, api_key = $3, external_id = $4,
         sync_interval_minutes = $5, enabled = 1, updated_at = datetime('now')`,
      [businessId, platform, apiKey, externalId, syncIntervalMinutes || 360]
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

// Trigger manual sync for current user's business
router.post('/trigger', authenticate, async (req, res) => {
  try {
    const { rows: member } = await pool.query(
      'SELECT business_id FROM business_members WHERE user_id = $1 LIMIT 1',
      [req.userId]
    );
    if (!member.length) {
      return res.status(400).json({ error: 'No business found' });
    }

    const result = await syncBusiness(member[0].business_id);
    res.json(result);
  } catch (err) {
    console.error('Manual sync error:', err);
    res.status(500).json({ error: 'Sync failed: ' + err.message });
  }
});

// Admin: trigger sync for all businesses
router.post('/sync-all', authenticate, async (req, res) => {
  try {
    const results = await syncAll();
    res.json({ results });
  } catch (err) {
    console.error('Sync-all error:', err);
    res.status(500).json({ error: 'Sync-all failed' });
  }
});

export default router;
