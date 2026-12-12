import { Router } from 'express';
import { pool } from '../db.js';
import { validateBody } from '../middleware/validate.js';
import { schemas } from '../schemas.js';
import { authenticate } from './auth.js';
import { loadSampleReviews, removeSampleReviews, sampleTypeForIndustry } from '../services/sampleData.js';

const router = Router();

async function requireAdmin(businessId, userId) {
  const { rows } = await pool.query(
    `SELECT bm.role, b.industry FROM business_members bm
     JOIN businesses b ON b.id = bm.business_id
     WHERE bm.business_id = $1 AND bm.user_id = $2`,
    [businessId, userId]
  );
  return rows[0] || null;
}

// Get all businesses for current user
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT b.id, b.name, b.industry, b.location, b.created_at, bm.role
       FROM businesses b
       JOIN business_members bm ON b.id = bm.business_id
       WHERE bm.user_id = $1
       ORDER BY b.created_at DESC`,
      [req.userId]
    );

    res.json({ businesses: result.rows });
  } catch {
    res.status(500).json({ error: 'Failed to fetch businesses' });
  }
});

// Create a new business
router.post('/', authenticate, validateBody(schemas.businessCreate), async (req, res) => {
  try {
    const { name, industry, location } = req.body;
    if (!name) return res.status(400).json({ error: 'Business name is required' });

    const bizResult = await pool.query(
      `INSERT INTO businesses (owner_id, name, industry, location)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, industry, location, created_at`,
      [req.userId, name, industry || 'Other', location || '']
    );

    const business = bizResult.rows[0];

    // Add owner as member
    await pool.query(
      `INSERT INTO business_members (business_id, user_id, role)
       VALUES ($1, $2, 'owner')`,
      [business.id, req.userId]
    );

    res.json({ business: { ...business, role: 'owner' } });
  } catch (err) {
    console.error('Create business error:', err);
    res.status(500).json({ error: 'Failed to create business' });
  }
});

// Update business
router.put('/:id', authenticate, validateBody(schemas.businessUpdate), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, industry, location } = req.body;

    // Check user is owner or admin
    const memberCheck = await pool.query(
      `SELECT role FROM business_members WHERE business_id = $1 AND user_id = $2`,
      [id, req.userId]
    );

    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Not a member of this business' });
    }

    if (!['owner', 'admin'].includes(memberCheck.rows[0].role)) {
      return res.status(403).json({ error: 'Only owners and admins can update business' });
    }

    const result = await pool.query(
      `UPDATE businesses
       SET name = COALESCE($1, name),
           industry = COALESCE($2, industry),
           location = COALESCE($3, location),
           updated_at = datetime('now')
       WHERE id = $4
       RETURNING id, name, industry, location, updated_at`,
      [name, industry, location, id]
    );

    res.json({ business: result.rows[0] });
  } catch {
    res.status(500).json({ error: 'Failed to update business' });
  }
});

// Get team members for a business
router.get('/:id/members', authenticate, async (req, res) => {
  try {
    const { id } = req.params;

    // Verify user is member
    const memberCheck = await pool.query(
      `SELECT role FROM business_members WHERE business_id = $1 AND user_id = $2`,
      [id, req.userId]
    );

    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Not a member of this business' });
    }

    const result = await pool.query(
      `SELECT u.id, u.email, u.business_name, bm.role, bm.created_at as joined_at
       FROM business_members bm
       JOIN users u ON bm.user_id = u.id
       WHERE bm.business_id = $1
       ORDER BY bm.created_at`,
      [id]
    );

    res.json({ members: result.rows });
  } catch {
    res.status(500).json({ error: 'Failed to fetch members' });
  }
});

// Invite member to business
router.post('/:id/invite', authenticate, validateBody(schemas.invite), async (req, res) => {
  try {
    const { id } = req.params;
    const { email, role } = req.body;

    if (!email) return res.status(400).json({ error: 'Email is required' });
    if (!['admin', 'member'].includes(role || 'member')) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    // Check user is owner or admin
    const memberCheck = await pool.query(
      `SELECT role FROM business_members WHERE business_id = $1 AND user_id = $2`,
      [id, req.userId]
    );

    if (memberCheck.rows.length === 0 || !['owner', 'admin'].includes(memberCheck.rows[0].role)) {
      return res.status(403).json({ error: 'Only owners and admins can invite members' });
    }

    // Find user by email
    const userResult = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found. They must sign up first.' });
    }

    const targetUserId = userResult.rows[0].id;

    // Check if already a member
    const existing = await pool.query(
      `SELECT id FROM business_members WHERE business_id = $1 AND user_id = $2`,
      [id, targetUserId]
    );

    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'User is already a member' });
    }

    // Add member
    await pool.query(
      `INSERT INTO business_members (business_id, user_id, role)
       VALUES ($1, $2, $3)`,
      [id, targetUserId, role || 'member']
    );

    res.json({ message: 'Member invited successfully' });
  } catch (err) {
    console.error('Invite error:', err);
    res.status(500).json({ error: 'Failed to invite member' });
  }
});

// Update member role
router.put('/:id/members/:userId', authenticate, validateBody(schemas.memberRole), async (req, res) => {
  try {
    const { id, userId } = req.params;
    const { role } = req.body;

    if (!['admin', 'member'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    // Check user is owner
    const memberCheck = await pool.query(
      `SELECT role FROM business_members WHERE business_id = $1 AND user_id = $2`,
      [id, req.userId]
    );

    if (memberCheck.rows.length === 0 || memberCheck.rows[0].role !== 'owner') {
      return res.status(403).json({ error: 'Only owners can change roles' });
    }

    // Can't change own role
    if (userId === req.userId) {
      return res.status(400).json({ error: 'Cannot change your own role' });
    }

    await pool.query(
      `UPDATE business_members SET role = $1 WHERE business_id = $2 AND user_id = $3`,
      [role, id, userId]
    );

    res.json({ message: 'Role updated' });
  } catch {
    res.status(500).json({ error: 'Failed to update role' });
  }
});

// Remove member from business
router.delete('/:id/members/:userId', authenticate, async (req, res) => {
  try {
    const { id, userId } = req.params;

    // Check user is owner or admin, or removing themselves
    const memberCheck = await pool.query(
      `SELECT role FROM business_members WHERE business_id = $1 AND user_id = $2`,
      [id, req.userId]
    );

    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Not a member' });
    }

    const isSelf = userId === req.userId;
    const hasPermission = ['owner', 'admin'].includes(memberCheck.rows[0].role);

    if (!isSelf && !hasPermission) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    // Can't remove owner
    const targetCheck = await pool.query(
      `SELECT role FROM business_members WHERE business_id = $1 AND user_id = $2`,
      [id, userId]
    );

    if (targetCheck.rows[0]?.role === 'owner' && !isSelf) {
      return res.status(400).json({ error: 'Cannot remove the owner' });
    }

    await pool.query(
      `DELETE FROM business_members WHERE business_id = $1 AND user_id = $2`,
      [id, userId]
    );

    res.json({ message: 'Member removed' });
  } catch {
    res.status(500).json({ error: 'Failed to remove member' });
  }
});

// Load demo reviews + analyses so a new business sees value with no AI key
router.post('/:id/sample', authenticate, async (req, res) => {
  try {
    const member = await requireAdmin(req.params.id, req.userId);
    if (!member || !['owner', 'admin'].includes(member.role)) {
      return res.status(403).json({ error: 'Only owners/admins can load sample data' });
    }

    const requested = req.body?.type;
    const type = ['hotel', 'shop'].includes(requested)
      ? requested
      : sampleTypeForIndustry(member.industry);

    const result = await loadSampleReviews(req.params.id, type);
    res.json(result);
  } catch (err) {
    console.error('Load sample error:', err);
    res.status(500).json({ error: 'Failed to load sample reviews' });
  }
});

// Remove only demo reviews (real reviews are untouched)
router.delete('/:id/sample', authenticate, async (req, res) => {
  try {
    const member = await requireAdmin(req.params.id, req.userId);
    if (!member || !['owner', 'admin'].includes(member.role)) {
      return res.status(403).json({ error: 'Only owners/admins can remove sample data' });
    }
    const deleted = await removeSampleReviews(req.params.id);
    res.json({ deleted });
  } catch {
    res.status(500).json({ error: 'Failed to remove sample reviews' });
  }
});

// Delete business (owner only)
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params;

    const memberCheck = await pool.query(
      `SELECT role FROM business_members WHERE business_id = $1 AND user_id = $2`,
      [id, req.userId]
    );

    if (memberCheck.rows.length === 0 || memberCheck.rows[0].role !== 'owner') {
      return res.status(403).json({ error: 'Only owners can delete businesses' });
    }

    await pool.query('DELETE FROM businesses WHERE id = $1', [id]);
    res.json({ message: 'Business deleted' });
  } catch {
    res.status(500).json({ error: 'Failed to delete business' });
  }
});

export default router;
