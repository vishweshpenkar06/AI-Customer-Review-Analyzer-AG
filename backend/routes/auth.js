import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { validateBody } from '../middleware/validate.js';
import { schemas } from '../schemas.js';

const router = Router();
// ponytail: forgeable-token guard — in production a missing secret must fail loud, not fall back
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production');
}
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';

// Generate JWT
function generateToken(user) {
  return jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
}

// Auth middleware
export function authenticate(req, res, next) {
  const token = req.cookies.token || req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

// Single camelCase user shape for every auth response. Signup used to return raw
// snake_case columns, so businessName was undefined until the next page refresh.
function publicUser(row, businessId) {
  return {
    id: row.id,
    email: row.email,
    businessName: row.business_name,
    industry: row.industry,
    location: row.location,
    subscriptionTier: row.subscription_tier || 'free',
    onboardingComplete: row.onboarding_complete,
    ...(businessId ? { business_id: businessId } : {}),
  };
}

// Signup
router.post('/signup', validateBody(schemas.signup), async (req, res) => {
  try {
    const { email, password, businessName, industry, location } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    // Check if user exists
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Create user
    const result = await pool.query(
      `INSERT INTO users (email, password_hash, business_name, industry, location)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, email, business_name, industry, location,
                 subscription_tier, onboarding_complete, created_at`,
      [email, passwordHash, businessName || 'My Business', industry || 'Other', location || '']
    );

    const user = result.rows[0];

    // Create default business
    const bizResult = await pool.query(
      `INSERT INTO businesses (owner_id, name, industry, location)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [user.id, businessName || 'My Business', industry || 'Other', location || '']
    );

    // Add owner as business member
    await pool.query(
      `INSERT INTO business_members (business_id, user_id, role)
       VALUES ($1, $2, 'owner')`,
      [bizResult.rows[0].id, user.id]
    );

    const token = generateToken(user);
    res.cookie('token', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' });
    res.json({ user: publicUser(user, bizResult.rows[0].id), token });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Signup failed' });
  }
});

// Login
router.post('/login', validateBody(schemas.login), async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const result = await pool.query(
      'SELECT id, email, password_hash, business_name, industry, location, subscription_tier, onboarding_complete FROM users WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      // Generic message — distinct "no account" vs "bad password" enables email enumeration
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = result.rows[0];
    const validPassword = await bcrypt.compare(password, user.password_hash);
    
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Get user's business
    const bizResult = await pool.query(
      'SELECT id FROM business_members WHERE user_id = $1 LIMIT 1',
      [user.id]
    );

    const token = generateToken(user);
    res.cookie('token', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' });
    res.json({ user: publicUser(user, bizResult.rows[0]?.id), token });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Logout
router.post('/logout', (req, res) => {
  res.clearCookie('token', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' });
  res.json({ message: 'Logged out' });
});

// Get current user
router.get('/me', authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.email, u.business_name, u.industry, u.location,
              u.subscription_tier, u.onboarding_complete, bm.business_id
       FROM users u
       LEFT JOIN business_members bm ON u.id = bm.user_id
       WHERE u.id = $1
       ORDER BY bm.created_at
       LIMIT 1`,
      [req.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Same camelCase shape as login — /me used to return snake_case and wiped
    // user.businessName on every page refresh
    res.json({ user: publicUser(result.rows[0], result.rows[0].business_id) });
  } catch {
    res.status(500).json({ error: 'Failed to get user' });
  }
});

// Forgot password - send reset token
router.post('/forgot-password', validateBody(schemas.forgotPassword), async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required' });

    const result = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    
    // Always return success to prevent email enumeration
    if (result.rows.length === 0) {
      return res.json({ message: 'If an account exists, a reset link has been sent.' });
    }

    // Generate reset token (valid for 1 hour)
    const resetToken = jwt.sign(
      { userId: result.rows[0].id, type: 'password-reset' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    // Store reset token with expiry (SQLite dialect)
    await pool.query(
      `INSERT INTO password_resets (user_id, token, expires_at)
       VALUES ($1, $2, datetime('now', '+1 hour'))
       ON CONFLICT (user_id) DO UPDATE SET token = excluded.token, expires_at = datetime('now', '+1 hour')`,
      [result.rows[0].id, resetToken]
    );

    // ponytail: dev-only convenience — the reset link needs email delivery in prod;
    // returning the token unconditionally was a full account-takeover hole
    if (process.env.NODE_ENV !== 'production') {
      console.log(`Password reset token for ${email}: ${resetToken}`);
      return res.json({ message: 'If an account exists, a reset link has been sent.', resetToken });
    }

    res.json({ message: 'If an account exists, a reset link has been sent.' });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ error: 'Failed to process request' });
  }
});

// Reset password with token
router.post('/reset-password', validateBody(schemas.resetPassword), async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) {
      return res.status(400).json({ error: 'Token and new password are required' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    // Verify token
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch {
      return res.status(400).json({ error: 'Invalid or expired token' });
    }

    if (decoded.type !== 'password-reset') {
      return res.status(400).json({ error: 'Invalid token type' });
    }

    // Check if token exists and hasn't been used
    const resetResult = await pool.query(
      `SELECT id FROM password_resets
       WHERE user_id = $1 AND token = $2 AND expires_at > datetime('now') AND used = FALSE`,
      [decoded.userId, token]
    );

    if (resetResult.rows.length === 0) {
      return res.status(400).json({ error: 'Token invalid or already used' });
    }

    // Hash new password
    const passwordHash = await bcrypt.hash(newPassword, 12);

    // Update password
    await pool.query("UPDATE users SET password_hash = $1, updated_at = datetime('now') WHERE id = $2", [
      passwordHash,
      decoded.userId
    ]);

    // Mark token as used
    await pool.query('UPDATE password_resets SET used = TRUE WHERE id = $1', [resetResult.rows[0].id]);

    res.json({ message: 'Password reset successful' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

// Update user
router.put('/me', authenticate, validateBody(schemas.updateMe), async (req, res) => {
  try {
    // subscription_tier is deliberately not client-writable (demo self-upgrade removed).
    const { businessName, industry, location, onboardingComplete } = req.body;

    const result = await pool.query(
      `UPDATE users
       SET business_name = COALESCE($1, business_name),
           industry = COALESCE($2, industry),
           location = COALESCE($3, location),
           onboarding_complete = COALESCE($4, onboarding_complete),
           updated_at = datetime('now')
       WHERE id = $5
       RETURNING id, email, business_name, industry, location, subscription_tier, onboarding_complete`,
      [businessName, industry, location, onboardingComplete, req.userId]
    );

    const u = result.rows[0];
    res.json({ user: publicUser(u) });
  } catch {
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// Export everything tied to the account (never includes the password hash)
router.get('/export', authenticate, async (req, res) => {
  try {
    const { rows: users } = await pool.query(
      `SELECT id, email, business_name, industry, location, subscription_tier, onboarding_complete, created_at, updated_at
       FROM users WHERE id = $1`,
      [req.userId]
    );
    if (!users.length) return res.status(404).json({ error: 'User not found' });

    const { rows: businesses } = await pool.query(
      `SELECT b.* FROM businesses b
       JOIN business_members bm ON bm.business_id = b.id
       WHERE bm.user_id = $1 ORDER BY b.created_at`,
      [req.userId]
    );
    const businessIds = businesses.map(b => b.id);
    // Per-business queries keep this portable across SQLite and Postgres.
    const scoped = async sql => {
      const all = [];
      for (const id of businessIds) {
        const { rows } = await pool.query(sql, [id]);
        all.push(...rows);
      }
      return all;
    };

    const [reviews, analyses, reviewAnalyses, reviewAspects, fixes] = businessIds.length
      ? await Promise.all([
          scoped('SELECT * FROM reviews WHERE business_id = $1 ORDER BY created_at'),
          scoped('SELECT * FROM ai_analyses WHERE business_id = $1 ORDER BY created_at'),
          scoped('SELECT * FROM review_analyses WHERE business_id = $1 ORDER BY analyzed_at'),
          scoped('SELECT * FROM review_aspects WHERE business_id = $1 ORDER BY created_at'),
          scoped('SELECT * FROM fixes WHERE business_id = $1 ORDER BY created_at'),
        ])
      : [[], [], [], [], []];

    const { rows: feedback } = await pool.query(
      'SELECT type, message, contact, created_at FROM feedback WHERE user_id = $1 ORDER BY created_at',
      [req.userId]
    );

    res.json({
      exportedAt: new Date().toISOString(),
      user: users[0],
      businesses,
      reviews,
      analyses,
      reviewAnalyses,
      reviewAspects,
      fixes,
      feedback,
    });
  } catch {
    res.status(500).json({ error: 'Failed to export account data' });
  }
});

// Delete the account and everything it owns (FK cascades remove business data)
router.delete('/account', authenticate, validateBody(schemas.deleteAccount), async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [req.userId]);
    if (!rows.length) return res.status(404).json({ error: 'User not found' });

    const valid = await bcrypt.compare(req.body.password, rows[0].password_hash);
    if (!valid) return res.status(401).json({ error: 'Incorrect password' });

    await pool.query('DELETE FROM users WHERE id = $1', [req.userId]);
    res.clearCookie('token', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' });
    res.clearCookie('csrf', { httpOnly: false, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' });
    res.json({ message: 'Account deleted' });
  } catch {
    res.status(500).json({ error: 'Failed to delete account' });
  }
});

export default router;
