import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';

const router = Router();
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

// Signup
router.post('/signup', async (req, res) => {
  try {
    const { email, password, businessName, industry, location } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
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
       RETURNING id, email, business_name, industry, location, created_at`,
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
    res.cookie('token', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production' });
    res.json({ user: { ...user, business_id: bizResult.rows[0].id }, token });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Signup failed' });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const result = await pool.query(
      'SELECT id, email, password_hash, business_name, industry, location, onboarding_complete FROM users WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'No account found. Please sign up first.' });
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
    res.cookie('token', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production' });
    res.json({
      user: {
        id: user.id,
        email: user.email,
        businessName: user.business_name,
        industry: user.industry,
        location: user.location,
        onboardingComplete: user.onboarding_complete,
        business_id: bizResult.rows[0]?.id
      },
      token
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Logout
router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ message: 'Logged out' });
});

// Get current user
router.get('/me', authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.email, u.business_name, u.industry, u.location, u.onboarding_complete,
              bm.business_id
       FROM users u
       LEFT JOIN business_members bm ON u.id = bm.user_id
       WHERE u.id = $1`,
      [req.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ user: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get user' });
  }
});

// Forgot password - send reset token
router.post('/forgot-password', async (req, res) => {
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

    // Store reset token with expiry
    await pool.query(
      `INSERT INTO password_resets (user_id, token, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '1 hour')
       ON CONFLICT (user_id) DO UPDATE SET token = $2, expires_at = NOW() + INTERVAL '1 hour'`,
      [result.rows[0].id, resetToken]
    );

    // In production, send email here. For now, log the token.
    console.log(`Password reset token for ${email}: ${resetToken}`);
    
    res.json({ message: 'If an account exists, a reset link has been sent.', resetToken });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ error: 'Failed to process request' });
  }
});

// Reset password with token
router.post('/reset-password', async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) {
      return res.status(400).json({ error: 'Token and new password are required' });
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
       WHERE user_id = $1 AND token = $2 AND expires_at > NOW() AND used = FALSE`,
      [decoded.userId, token]
    );

    if (resetResult.rows.length === 0) {
      return res.status(400).json({ error: 'Token invalid or already used' });
    }

    // Hash new password
    const passwordHash = await bcrypt.hash(newPassword, 12);

    // Update password
    await pool.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [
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
router.put('/me', authenticate, async (req, res) => {
  try {
    const { businessName, industry, location, onboardingComplete } = req.body;
    
    const result = await pool.query(
      `UPDATE users 
       SET business_name = COALESCE($1, business_name),
           industry = COALESCE($2, industry),
           location = COALESCE($3, location),
           onboarding_complete = COALESCE($4, onboarding_complete),
           updated_at = NOW()
       WHERE id = $5
       RETURNING id, email, business_name, industry, location, onboarding_complete`,
      [businessName, industry, location, onboardingComplete, req.userId]
    );

    res.json({ user: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update user' });
  }
});

export default router;
