import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ponytail: lazy init — read DB_PATH at first use so tests can set it before import
let _db;
function getDb() {
  if (!_db) {
    const DB_PATH = process.env.DB_PATH || join(__dirname, 'reviewiq.db');
    _db = new Database(DB_PATH);
    _db.pragma('journal_mode = WAL');
    _db.pragma('foreign_keys = ON');
  }
  return _db;
}

// Create tables on first access
let _initialized = false;
function ensureTables() {
  if (_initialized) return;
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      business_name TEXT DEFAULT 'My Business',
      industry TEXT DEFAULT 'Other',
      location TEXT DEFAULT '',
      subscription_tier TEXT DEFAULT 'free',
      onboarding_complete INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS businesses (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      industry TEXT DEFAULT 'Other',
      location TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS business_members (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(business_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      raw_text TEXT NOT NULL,
      source TEXT DEFAULT 'manual',
      author_name TEXT,
      star_rating INTEGER CHECK (star_rating >= 1 AND star_rating <= 5),
      review_date TEXT DEFAULT (date('now')),
      external_id TEXT,
      is_sample INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(business_id, source, external_id)
    );

    CREATE TABLE IF NOT EXISTS ai_analyses (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      review_id TEXT NOT NULL UNIQUE REFERENCES reviews(id) ON DELETE CASCADE,
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      sentiment_score INTEGER CHECK (sentiment_score >= 0 AND sentiment_score <= 100),
      sentiment_label TEXT CHECK (sentiment_label IN ('positive', 'neutral', 'negative')),
      themes TEXT DEFAULT '[]',
      emotions TEXT DEFAULT '[]',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS responses (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      review_id TEXT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      response_text TEXT NOT NULL,
      tone TEXT DEFAULT 'Professional',
      status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'sent')),
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS draft_queue (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      review_id TEXT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
      draft_text TEXT NOT NULL,
      tone TEXT DEFAULT 'Professional',
      status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      generated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS chat_history (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
      text TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(user_id)
    );

    CREATE TABLE IF NOT EXISTS sync_config (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      business_id TEXT NOT NULL UNIQUE REFERENCES businesses(id) ON DELETE CASCADE,
      platform TEXT NOT NULL CHECK (platform IN ('google', 'yelp')),
      api_key TEXT NOT NULL,
      external_id TEXT NOT NULL,
      sync_interval_minutes INTEGER DEFAULT 360,
      last_sync_at TEXT,
      enabled INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS briefing_config (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      business_id TEXT NOT NULL UNIQUE REFERENCES businesses(id) ON DELETE CASCADE,
      enabled INTEGER DEFAULT 0,
      frequency TEXT DEFAULT 'daily' CHECK (frequency IN ('daily', 'weekly')),
      time_of_day TEXT DEFAULT '09:00',
      day_of_week INTEGER DEFAULT 1,
      email_to TEXT,
      last_sent_at TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS alert_config (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      business_id TEXT NOT NULL UNIQUE REFERENCES businesses(id) ON DELETE CASCADE,
      enabled INTEGER DEFAULT 0,
      threshold_score INTEGER DEFAULT 30,
      webhook_url TEXT,
      email_to TEXT,
      last_triggered_at TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      type TEXT NOT NULL DEFAULT 'alert',
      title TEXT NOT NULL,
      body TEXT,
      read INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      business_id TEXT REFERENCES businesses(id) ON DELETE CASCADE,
      type TEXT DEFAULT 'general',
      message TEXT NOT NULL,
      contact TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS review_analyses (
      review_id TEXT PRIMARY KEY REFERENCES reviews(id) ON DELETE CASCADE,
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      overall TEXT CHECK (overall IN ('happy', 'mixed', 'unhappy')),
      score INTEGER DEFAULT 50,
      language TEXT DEFAULT 'en',
      urgent INTEGER DEFAULT 0,
      urgent_reason TEXT,
      needs_reply INTEGER DEFAULT 0,
      prompt_version INTEGER DEFAULT 1,
      model TEXT,
      analyzed_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS review_aspects (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      review_id TEXT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      aspect TEXT NOT NULL,
      mood TEXT CHECK (mood IN ('positive', 'negative', 'neutral')),
      severity INTEGER CHECK (severity >= 1 AND severity <= 3),
      evidence TEXT NOT NULL,
      owner_can_fix INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_jobs (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      kind TEXT NOT NULL DEFAULT 'analyze',
      status TEXT NOT NULL DEFAULT 'queued',
      total INTEGER DEFAULT 0,
      done INTEGER DEFAULT 0,
      error TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      finished_at TEXT
    );

    CREATE TABLE IF NOT EXISTS fixes (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      aspect TEXT NOT NULL,
      title TEXT NOT NULL,
      detail TEXT,
      effort TEXT DEFAULT 'medium',
      cost TEXT DEFAULT 'low',
      impact TEXT DEFAULT 'medium',
      status TEXT DEFAULT 'planned' CHECK (status IN ('planned', 'doing', 'done')),
      baseline_mentions INTEGER,
      created_at TEXT DEFAULT (datetime('now')),
      started_at TEXT,
      done_at TEXT
    );

    CREATE TABLE IF NOT EXISTS usage (
      business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
      month TEXT NOT NULL,
      reviews_analyzed INTEGER DEFAULT 0,
      replies_drafted INTEGER DEFAULT 0,
      PRIMARY KEY (business_id, month)
    );
  `);

  // Lightweight migration for existing SQLite files.
  const reviewColumns = db.prepare('PRAGMA table_info(reviews)').all();
  if (!reviewColumns.some(c => c.name === 'is_sample')) {
    db.exec('ALTER TABLE reviews ADD COLUMN is_sample INTEGER DEFAULT 0');
  }

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_reviews_business ON reviews(business_id);
    CREATE INDEX IF NOT EXISTS idx_reviews_date ON reviews(review_date);
    CREATE INDEX IF NOT EXISTS idx_analyses_review ON ai_analyses(review_id);
    CREATE INDEX IF NOT EXISTS idx_analyses_business ON ai_analyses(business_id);
    CREATE INDEX IF NOT EXISTS idx_responses_review ON responses(review_id);
    CREATE INDEX IF NOT EXISTS idx_chat_history_business ON chat_history(business_id);
    CREATE INDEX IF NOT EXISTS idx_business_members_user ON business_members(user_id);
    CREATE INDEX IF NOT EXISTS idx_business_members_business ON business_members(business_id);
    CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets(user_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_business ON notifications(business_id, read, created_at);
    CREATE INDEX IF NOT EXISTS idx_feedback_created ON feedback(created_at);
    CREATE INDEX IF NOT EXISTS idx_review_analyses_business ON review_analyses(business_id);
    CREATE INDEX IF NOT EXISTS idx_review_aspects_aspect ON review_aspects(business_id, aspect);
    CREATE INDEX IF NOT EXISTS idx_review_aspects_review ON review_aspects(review_id);
    CREATE INDEX IF NOT EXISTS idx_ai_jobs_business ON ai_jobs(business_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_fixes_business ON fixes(business_id, aspect, status);
  `);

  // Set only after success — a failed schema run must be retried on the next query.
  _initialized = true;
}

// Wrapper to match pg pool interface — lazily initializes DB + tables on first query
export const pool = {
  query: (sql, params = []) => {
    ensureTables();
    const db = getDb();

    // $1-style placeholders are natively valid SQLite NAMED parameters, so the SQL
    // passes through untouched and we bind by number. This keeps rereferences
    // ($n used twice in upserts/INSERT..SELECT) correct — plain ? conversion broke them.
    const used = new Set([...sql.matchAll(/\$(\d+)/g)].map(m => m[1]));
    const bind = {};
    params.forEach((v, i) => {
      if (!used.has(String(i + 1))) return;
      // better-sqlite3 cannot bind booleans; SQLite stores them as 0/1
      bind[String(i + 1)] = typeof v === 'boolean' ? (v ? 1 : 0) : v;
    });

    // Check if it's a SELECT query or has RETURNING (need to get rows back)
    const upperSql = sql.trim().toUpperCase();
    const needsRows = upperSql.startsWith('SELECT') || upperSql.startsWith('WITH') || upperSql.includes('RETURNING');
    if (needsRows) {
      const rows = db.prepare(sql).all(bind);
      return { rows, rowCount: rows.length };
    } else {
      const result = db.prepare(sql).run(bind);
      return { rows: [], rowCount: result.changes };
    }
  }
};

export default {
  get prepare() { return getDb().prepare.bind(getDb()); },
  get exec() { return getDb().exec.bind(getDb()); },
  get pragma() { return getDb().pragma.bind(getDb()); },
  get transaction() { return getDb().transaction.bind(getDb()); },
};
