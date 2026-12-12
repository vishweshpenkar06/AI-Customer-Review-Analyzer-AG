-- ReviewIQ initial Postgres schema (mirrors the SQLite schema in backend/db.js).
-- Applied automatically on first query when DATABASE_URL is set.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  business_name TEXT DEFAULT 'My Business',
  industry TEXT DEFAULT 'Other',
  location TEXT DEFAULT '',
  subscription_tier TEXT DEFAULT 'free',
  onboarding_complete INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS businesses (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  industry TEXT DEFAULT 'Other',
  location TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS business_members (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(business_id, user_id)
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  raw_text TEXT NOT NULL,
  source TEXT DEFAULT 'manual',
  author_name TEXT,
  star_rating INTEGER CHECK (star_rating >= 1 AND star_rating <= 5),
  review_date DATE DEFAULT CURRENT_DATE,
  external_id TEXT,
  is_sample INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(business_id, source, external_id)
);

CREATE TABLE IF NOT EXISTS ai_analyses (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  review_id TEXT NOT NULL UNIQUE REFERENCES reviews(id) ON DELETE CASCADE,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  sentiment_score INTEGER CHECK (sentiment_score >= 0 AND sentiment_score <= 100),
  sentiment_label TEXT CHECK (sentiment_label IN ('positive', 'neutral', 'negative')),
  themes TEXT DEFAULT '[]',
  emotions TEXT DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS responses (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  review_id TEXT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  response_text TEXT NOT NULL,
  tone TEXT DEFAULT 'Professional',
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'sent')),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS draft_queue (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  review_id TEXT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  draft_text TEXT NOT NULL,
  tone TEXT DEFAULT 'Professional',
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  generated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chat_history (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  text TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS password_resets (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id)
);

CREATE TABLE IF NOT EXISTS sync_config (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  business_id TEXT NOT NULL UNIQUE REFERENCES businesses(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('google', 'yelp')),
  api_key TEXT NOT NULL,
  external_id TEXT NOT NULL,
  sync_interval_minutes INTEGER DEFAULT 360,
  last_sync_at TIMESTAMPTZ,
  enabled INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS briefing_config (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  business_id TEXT NOT NULL UNIQUE REFERENCES businesses(id) ON DELETE CASCADE,
  enabled INTEGER DEFAULT 0,
  frequency TEXT DEFAULT 'daily' CHECK (frequency IN ('daily', 'weekly')),
  time_of_day TEXT DEFAULT '09:00',
  day_of_week INTEGER DEFAULT 1,
  email_to TEXT,
  last_sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS alert_config (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  business_id TEXT NOT NULL UNIQUE REFERENCES businesses(id) ON DELETE CASCADE,
  enabled INTEGER DEFAULT 0,
  threshold_score INTEGER DEFAULT 30,
  webhook_url TEXT,
  email_to TEXT,
  last_triggered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'alert',
  title TEXT NOT NULL,
  body TEXT,
  read INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS feedback (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  business_id TEXT REFERENCES businesses(id) ON DELETE CASCADE,
  type TEXT DEFAULT 'general',
  message TEXT NOT NULL,
  contact TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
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
  analyzed_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS review_aspects (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  review_id TEXT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  aspect TEXT NOT NULL,
  mood TEXT CHECK (mood IN ('positive', 'negative', 'neutral')),
  severity INTEGER CHECK (severity >= 1 AND severity <= 3),
  evidence TEXT NOT NULL,
  owner_can_fix INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ai_jobs (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'analyze',
  status TEXT NOT NULL DEFAULT 'queued',
  total INTEGER DEFAULT 0,
  done INTEGER DEFAULT 0,
  error TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  finished_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS fixes (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  aspect TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT,
  effort TEXT DEFAULT 'medium',
  cost TEXT DEFAULT 'low',
  impact TEXT DEFAULT 'medium',
  status TEXT DEFAULT 'planned' CHECK (status IN ('planned', 'doing', 'done')),
  baseline_mentions INTEGER,
  created_at TIMESTAMPTZ DEFAULT now(),
  started_at TIMESTAMPTZ,
  done_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS usage (
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  month TEXT NOT NULL,
  reviews_analyzed INTEGER DEFAULT 0,
  replies_drafted INTEGER DEFAULT 0,
  PRIMARY KEY (business_id, month)
);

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
