import { Router } from 'express';
import { pool } from '../db.js';

const router = Router();

// List notifications for current business
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM notifications WHERE business_id = $1 ORDER BY created_at DESC LIMIT 50',
      [req.businessId]
    );
    res.json({ notifications: rows });
  } catch (err) {
    console.error(JSON.stringify({ timestamp: new Date().toISOString(), level: 'error', message: 'List notifications failed', error: err.message }));
    res.status(500).json({ error: 'Failed to load notifications' });
  }
});

// Unread count
router.get('/unread', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT COUNT(*) as count FROM notifications WHERE business_id = $1 AND read = 0',
      [req.businessId]
    );
    res.json({ count: rows[0]?.count || 0 });
  } catch (err) {
    res.json({ count: 0 });
  }
});

// Mark one as read
router.put('/:id/read', async (req, res) => {
  try {
    await pool.query('UPDATE notifications SET read = 1 WHERE id = $1 AND business_id = $2', [req.params.id, req.businessId]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

// Mark all as read
router.put('/read-all', async (req, res) => {
  try {
    await pool.query('UPDATE notifications SET read = 1 WHERE business_id = $1 AND read = 0', [req.businessId]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed' });
  }
});

export default router;
