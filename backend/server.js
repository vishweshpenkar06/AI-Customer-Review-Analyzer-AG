import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { pool } from './db.js';
import { logger, errorLogger } from './middleware/logger.js';
import { issueCsrf, requireCsrf } from './middleware/csrf.js';
import authRoutes from './routes/auth.js';
import reviewRoutes from './routes/reviews.js';
import analysisRoutes from './routes/analyses.js';
import geminiRoutes from './routes/gemini.js';
import businessRoutes from './routes/businesses.js';
import syncRoutes from './routes/sync.js';
import huggingfaceRoutes from './routes/huggingface.js';
import briefingRoutes from './routes/briefings.js';
import alertRoutes from './routes/alerts.js';
import notificationRoutes from './routes/notifications.js';
import feedbackRoutes from './routes/feedback.js';
import causeRoutes from './routes/causes.js';
import { syncAll } from './services/reviewSync.js';
import { runBriefings } from './services/briefingService.js';

const app = express();
const __dirname = dirname(fileURLToPath(import.meta.url));
const IS_MAIN = process.argv[1]?.endsWith('server.js');

// Behind a reverse proxy req.ip would be the proxy's IP — every client would share
// one rate-limit bucket and the whole site locks out after 100 requests
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));

// Request logging
app.use(logger);

// CSRF: readable cookie + required header on state-changing API requests.
// SameSite=Lax stays as the second line of defence.
app.use('/api', issueCsrf);
app.use('/api', requireCsrf);

// General rate limiting: 300 requests per 15 minutes
// (a dashboard load fires ~8 API calls; 100 locked out normal navigation)
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: req => req.path === '/health',
  message: { error: 'Too many requests, please try again later' },
});
app.use('/api/', generalLimiter);

// Stricter rate limiting for auth: 20 requests per 15 minutes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many auth attempts, please try again later' },
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/signup', authLimiter);
app.use('/api/auth/forgot-password', authLimiter);

// Strictest rate limiting for Gemini proxy: 30 requests per hour (cost control)
const geminiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'AI request limit reached. Please try again later.' },
});
app.use('/api/gemini', geminiLimiter);

// Rate limit for sync trigger (calls metered third-party APIs)
const syncLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Sync request limit reached. Please try again later.' },
});
app.use('/api/sync/trigger', syncLimiter);

// AI analysis jobs are metered and expensive
const analyzeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Analysis limit reached. Please try again later.' },
});
app.use('/api/businesses/:id/analyze', analyzeLimiter);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/analyses', analysisRoutes);
app.use('/api/gemini', geminiRoutes);
app.use('/api/businesses', businessRoutes);
app.use('/api/sync', syncRoutes);
app.use('/api/huggingface', huggingfaceRoutes);
app.use('/api/briefings', briefingRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/feedback', feedbackRoutes);

// Cause engine: /businesses/:id/analyze, /jobs/:id, /businesses/:id/causes..., /home
app.use('/api', causeRoutes);

// ponytail: simple setInterval cron — swap for node-cron if you need cron expressions
// Only run crons when this file is the entry point (not imported by tests)
if (IS_MAIN) {
  const SYNC_INTERVAL_MS = 60 * 60 * 1000; // 1 hour
  setInterval(async () => {
  try {
    const results = await syncAll();
    if (results.length) {
      console.log(JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'info',
        message: 'Scheduled sync completed',
        results,
      }));
    }
  } catch (err) {
    console.error(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'error',
      message: 'Scheduled sync failed',
      error: err.message,
    }));
  }
}, SYNC_INTERVAL_MS);

// Briefing cron — runs every 5 minutes, checks if any business is due
const BRIEFING_INTERVAL_MS = 5 * 60 * 1000;
setInterval(async () => {
  try {
    const results = await runBriefings();
    if (results.length) {
      console.log(JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'info',
        message: 'Briefing cron completed',
        results,
      }));
    }
  } catch (err) {
    console.error(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'error',
      message: 'Briefing cron failed',
      error: err.message,
    }));
  }
}, BRIEFING_INTERVAL_MS);
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// Single-container deployment: serve the built frontend if it exists.
// One service hosts API + SPA — no CORS setup, one free-tier host covers both.
import { existsSync } from 'fs';
const DIST = join(__dirname, '..', 'dist');
if (existsSync(DIST)) {
  app.use(express.static(DIST));
  // SPA fallback: any non-API GET renders the app
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(join(DIST, 'index.html'));
  });
}

// Error logging middleware
app.use(errorLogger);

// Error handling middleware — must take 4 args or Express treats it as normal middleware
app.use((err, req, res, _next) => {
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    error: process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'Something went wrong!',
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Start server
async function start() {
  const PORT = process.env.PORT || 3001;
  try {
    pool.query('SELECT 1');
    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'info',
      message: 'Database connected (SQLite)',
    }));
    
    app.listen(PORT, () => {
      console.log(JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'info',
        message: 'Server started',
        port: PORT,
        env: process.env.NODE_ENV || 'development',
      }));
    });
  } catch (err) {
    console.error(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'error',
      message: 'Failed to start server',
      error: err.message,
    }));
    process.exit(1);
  }
}

export { app };

// ponytail: only start listening when run directly (not imported by tests)
if (IS_MAIN) {
  start();
}
