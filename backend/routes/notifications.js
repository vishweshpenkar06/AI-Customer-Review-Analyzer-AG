import { Router } from 'express';
import { pool } from '../db.js';
import { authenticate } from './auth.js';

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

// All notification routes require auth — these were previously open and read a
// req.businessId that no middleware ever set (every call 500'd)

// List notifications for current business
router.get('/', authenticate, async (req, res) => {
  try {
    const businessId = await getBusinessId(req);
    if (!businessId) return res.json({ notifications: [] });
    const { rows } = await pool.query(
      'SELECT * FROM notifications WHERE business_id = $1 ORDER BY created_at DESC LIMIT 50',
      [businessId]
    );
    res.json({ notifications: rows });
  } catch (err) {
    console.error(JSON.stringify({ timestamp: new Date().toISOString(), level: 'error', message: 'List notifications failed', error: err.message }));
    res.status(500).json({ error: 'Failed to load notifications' });
  }
});

// Unread count
router.get('/unread', authenticate, async (req, res) => {
  try {
    const businessId = await getBusinessId(req);
    if (!businessId) return res.json({ count: 0 });
    const { rows } = await pool.query(
      'SELECT COUNT(*) as count FROM notifications WHERE business_id = $1 AND read = 0',
      [businessId]
    );
    res.json({ count: rows[0]?.count || 0 });
  } catch {
    res.json({ count: 0 });
  }
});

// Mark one as read
router.put('/:id/read', authenticate, async (req, res) => {
  try {
    const businessId = await getBusinessId(req);
    await pool.query('UPDATE notifications SET read = 1 WHERE id = $1 AND business_id = $2', [req.params.id, businessId]);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed' });
  }
});

// Mark all as read
router.put('/read-all', authenticate, async (req, res) => {
  try {
    const businessId = await getBusinessId(req);
    await pool.query('UPDATE notifications SET read = 1 WHERE business_id = $1 AND read = 0', [businessId]);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed' });
  }
});

export default router;
