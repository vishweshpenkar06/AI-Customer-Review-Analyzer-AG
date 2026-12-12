# ReviewIQ

**Find out _why_ your guests and customers are unhappy — and what to fix first.**

ReviewIQ reads your Google / Booking / Yelp / Zomato reviews (pasted or CSV) and turns them into a weekly to-do list for a small hotel or shop. Cause-first, not score-first.

> **Live demo:** _coming with the v2 rebuild._ Until then, run locally (60 seconds, see below).

## What works today

- Email/password accounts (JWT in an httpOnly cookie, CSRF-protected mutations)
- Mobile-first shell with bottom tabs and a polished light/dark design system
- Paste reviews or import a CSV, with column mapping
- Load a realistic demo dataset (60 hotel / 45 shop reviews) with ready-made insights — no AI key needed
- **Causes**: ranked reasons customers are unhappy, with real quotes, trend and share of negative feedback
- **Fix list**: 3 concrete fixes per cause, start/done tracking, and a 14-day before/after check
- AI analysis: mood, themes, emotions per review
- Dashboard: average score, trends, themes, recent activity
- AI Action Plan: 3–5 fixes from negative reviews
- AI reply drafts (Professional / Friendly / Apologetic / Grateful)
- Auto-Responder queue for low-star reviews
- Grounded Q&A over your reviews
- Weekly/daily email briefings (SMTP) and negative-review alerts (email + Slack webhook)
- Optional Google Places / Yelp Fusion sync (latest reviews only — see note below)
- PDF, Excel and CSV export
- In-app feedback captured to the database

**v2 roadmap:** cause-first Home, evidence quotes, fix tracking (“Did it work?”), sample-data demo, mobile-first navigation, plain-language copy, Postgres durability. See `docs/MASTERPLAN.md` and `docs/AUDIT.md`.

## Stack

React 19 + Vite 8 · Express 4 + SQLite locally / Postgres via `DATABASE_URL` (Neon-ready) · Gemini → Groq server-side fallback · JWT + bcrypt · Recharts · jsPDF.

## Quick start

Requirements: Node.js 20+.

```bash
npm install
cd backend && npm install && cd ..
cp backend/.env.example backend/.env   # add GEMINI_API_KEY (free)
npm run dev                            # API :3001 + app :5173 (proxied)
```

Open http://localhost:5173, sign up, and paste a few reviews.

AI keys are **server-side only** — users never enter a key. Without a key the app still runs and stores reviews, with neutral analysis fallbacks.

### Environment variables (`backend/.env`)

| Variable | Required | Purpose |
|---|---|---|
| `JWT_SECRET` | production | Token signing; startup fails in production if missing |
| `GEMINI_API_KEY` | for AI | Primary provider — free at https://aistudio.google.com/app/apikey |
| `GROQ_API_KEY` | optional | Free fallback when Gemini fails/rate-limits |
| `GROQ_MODEL` | optional | Defaults to `llama-3.3-70b-versatile` |
| `HUGGINGFACE_API_KEY` | optional | Secondary fallback proxy |
| `SYNC_ENCRYPTION_KEY` | for sync | 64-char hex (`openssl rand -hex 32`); encrypts third-party API keys |
| `DB_PATH` | optional | SQLite file (default `backend/reviewiq.db`); ignored when `DATABASE_URL` is set |
| `DATABASE_URL` | production | Postgres connection string (e.g. Neon). Migrations run automatically on first query |
| `FRONTEND_URL` | optional | CORS origin; unnecessary for same-origin dev proxy |
| `SMTP_HOST/PORT/USER/PASS/SECURE/FROM` | optional | Briefing + alert email |
| `LOG_LEVEL` | optional | `debug`, `info`, `warn`, `error` |
| `NODE_ENV`, `PORT` | optional | Runtime defaults |

Anything missing from `.env.example` should be added there.

## Deployment

One container serves the API and the built app. The frontend calls relative `/api`, so no `VITE_API_URL` is needed for the single-container setup.

```bash
docker build -t reviewiq .
docker run -p 3001:3001 -e JWT_SECRET=change-me -e GEMINI_API_KEY=xxx -v reviewiq-data:/data reviewiq
```

Render: **New → Blueprint → select this repo** (`render.yaml`). Paste `GEMINI_API_KEY` when prompted.

> **Data durability:** set `DATABASE_URL` to Neon Postgres for production so data survives redeploys. Without it, SQLite needs a persistent disk. Do not run pilots on free hosting without one of these.

### About review sync

Google Places returns only a handful of reviews and Yelp Fusion returns a few excerpts; neither is a full export. Paste and CSV are the reliable ingestion paths. API sync is a convenience, labelled as limited in the UI.

## Testing

```bash
npm run lint
npm test                 # frontend (Vitest, 67 tests)
npm run test:integration # backend (node:test, 43 tests; also runs on Postgres in CI)
npm run build
```

CI runs all of the above on every push/PR.

## Project structure

```
backend/
  server.js              # Express app, rate limits, crons, SPA serving
  db.js                  # SQLite schema + pg-like pool wrapper
  routes/                # auth, businesses, reviews, analyses, causes, ai, sync, briefings, alerts, notifications, feedback
  services/              # AI client, cause engine, sample data, sync, briefings, alerts, crypto
  test/                  # integration, regression and cause-engine tests
src/
  pages/                 # lazy-loaded screens (Dashboard, Causes, Reviews, Replies…)
  components/            # layout + UI primitives
  context/               # auth, reviews, theme
  services/              # api client, AI wrappers, exports, voice
  test/
docs/
  AUDIT.md               # phase findings
  MASTERPLAN.md          # v2 scope, rules, phases
  internal/              # historical agent notes
```

## License

MIT
