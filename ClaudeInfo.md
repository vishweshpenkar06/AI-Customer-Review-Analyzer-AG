# ClaudeInfo.md — AI Agent Guide for ReviewIQ

> This document contains everything an AI coding agent needs to read, understand, and modify this codebase.

---

## 1. What This Project Does

**ReviewIQ** is an AI-powered customer review analysis platform. Users paste or upload customer reviews (from Google, Yelp, Amazon, etc.), and the app:

1. **Analyzes sentiment** — classifies reviews as positive/neutral/negative with a 0-100 confidence score
2. **Extracts themes & emotions** — identifies what topics and feelings customers express
3. **Generates AI responses** — drafts tone-matched replies (Professional, Friendly, Apologetic, Grateful)
4. **Auto-responds** — AI pre-drafts responses for critical (low-rating) reviews in a queue
5. **Runs custom analysis** — domain-specific templates (delivery speed, quality, hygiene, etc.)
6. **Chats with data** — RAG-based AI Oracle answers natural language questions about review data
7. **Shows trends** — charts: sentiment over time, rating distribution, theme frequency, heatmap
8. **Generates executive briefings** — AI-written summaries, schedulable daily/weekly via email (SMTP)
9. **Exports reports** — PDF (executive format) and CSV/Excel raw data exports
10. **Multi-business support** — users can create/switch between businesses with team access
11. **Auto-syncs reviews** — pulls from Google Business Profile / Yelp on an interval (API keys encrypted at rest)
12. **Fires sentiment alerts** — Slack webhook + email when negative reviews arrive; in-app notification feed

---

## 2. Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Frontend | React | 19.2.4 |
| Build Tool | Vite (rolldown) | 8.0.1 |
| Routing | react-router-dom | 7.13.2 |
| Charts | Recharts | 3.8.1 |
| PDF Export | jsPDF + jspdf-autotable | 4.x / **5.x (standalone `autoTable(doc, opts)` API)** |
| CSV Parsing | PapaParse | 5.5.3 |
| Spreadsheets | xlsx | 0.18.5 |
| Notifications | react-hot-toast | 2.6.0 |
| Backend | Express.js | 4.x |
| Database | SQLite (better-sqlite3) | 12.x |
| Auth | JWT + bcryptjs + cookie-parser | 9.x / 2.x / 1.x |
| Security | Helmet + CORS + express-rate-limit | 7.x / 2.x / 7.x |
| Email | nodemailer (SMTP, optional) | 9.x |
| AI Primary | Google Gemini 1.5 Flash | via backend proxy (`backend/services/geminiClient.js`) |
| AI Fallback 1 | Groq (Llama 3.3 70B) | free tier, automatic fallback inside `callGemini()` |
| AI Fallback 2 | HuggingFace free tier | proxied server-side via `/api/huggingface/chat` |
| Deployment | Single container: Express serves built SPA | `Dockerfile`, `render.yaml` blueprint |
| Browser testing | Reticle MCP + SDK | see `.reticle.json`, `src/reticle-dev.js` |
| Testing | Vitest + @testing-library/react + jsdom; Node test runner for backend | |

---

## 3. Directory Structure

```
AI Customer Review Analyzer AG/
├── .reticle.json                      # Reticle browser-testing config (framework: vite-react)
├── src/                               # Frontend (React)
│   ├── App.jsx                       # Root component — Router, Auth/Review/Theme providers, Toaster
│   ├── main.jsx                      # Entry point (+ dev-only dynamic import of reticle-dev)
│   ├── reticle-dev.js                # Dev-only Reticle capability registration (testids/signals/stores)
│   ├── index.css                     # Design system: light+dark tokens ([data-theme='dark']), components
│   ├── pages/                        # 16 page components (all lazy-loaded):
│   │   ├── Landing.jsx               # Public landing page (hero, pricing, testimonials)
│   │   ├── Login.jsx / Signup.jsx    # Auth forms (data-testids: login-email/-password/-submit)
│   │   ├── ForgotPassword.jsx        # Password reset request (token returned in dev only)
│   │   ├── ResetPassword.jsx         # Password reset form (/reset-password/:token)
│   │   ├── Onboarding.jsx            # Wizard for new users
│   │   ├── Dashboard.jsx             # Bento-grid dashboard: briefing, stats, charts, activity
│   │   ├── UploadReviews.jsx         # Paste text or drag-drop CSV with column mapping modal
│   │   ├── ReviewExplorer.jsx        # Browse/search/filter all reviews
│   │   ├── Trends.jsx                # Charts: sentiment over time, themes, emotions
│   │   ├── AutoResponder.jsx         # AI drafts responses for critical reviews
│   │   ├── ReviewChat.jsx            # AI Oracle — RAG chat + voice input/output
│   │   ├── ResponseGenerator.jsx     # Manual AI response composer
│   │   ├── CustomAnalysis.jsx        # Domain-specific analysis templates
│   │   ├── Reports.jsx               # PDF/CSV/Excel export with time-range filter
│   │   └── Settings.jsx              # Profile, theme, sync, briefings, alerts, backup, subscription
│   ├── components/
│   │   ├── Layout/
│   │   │   ├── Sidebar.jsx           # Responsive nav (data-testids: nav-dashboard, nav-upload, ...)
│   │   │   └── Header.jsx            # Title bar, command palette, notification bell + polling
│   │   ├── UI/
│   │   │   ├── Modal.jsx, StatCard.jsx, SentimentBadge.jsx, ThemeChip.jsx
│   │   │   ├── EmptyState.jsx, CommandPalette.jsx, KeyboardShortcuts.jsx, ProgressRing.jsx
│   │   ├── BusinessSwitcher.jsx      # Multi-business switching
│   │   └── ErrorBoundary.jsx         # React error boundary
│   ├── context/
│   │   ├── AuthContext.jsx            # Auth state (JWT in localStorage 'reviewiq_token')
│   │   ├── ReviewContext.jsx          # Reviews/analyses/responses/chat/drafts + computed stats
│   │   └── ThemeContext.jsx           # Light/dark; sets [data-theme] on <html>, persists to localStorage
│   ├── hooks/
│   │   ├── useDebounce.js, useTheme.js
│   ├── services/
│   │   ├── api.js                    # HTTP client: auth/reviews/analyses/gemini/businesses/sync/briefings/alerts/notifications APIs
│   │   ├── geminiService.js          # 5 AI agents w/ backend→HuggingFace fallback chain
│   │   ├── unifiedAI.js              # HF provider singleton (server-proxied, no client key)
│   │   ├── huggingface.js            # HF proxy client + FREE_MODELS/TASK_MODELS catalog
│   │   ├── voiceService.js           # Web Speech API; onStateChange() is a listener registry
│   │   └── exportService.js          # PDF (autoTable v5 standalone) / Excel / hardened CSV export
│   ├── styles/responsive.js          # Injected responsive styles
│   └── test/                         # Vitest suites (components, services, hooks, context)
├── backend/                           # Express.js API server (port 3001)
│   ├── server.js                     # App, rate limiters (trust proxy=1), setInterval crons
│   ├── db.js                         # SQLite schema (13 tables) + pg-style pool wrapper ($n → named params)
│   ├── services/
│   │   ├── geminiClient.js           # Shared callGemini()/cleanJSON() — used by routes AND briefingService
│   │   ├── reviewSync.js, briefingService.js, alertService.js, crypto.js
│   │   ├── middleware/logger.js, validation.js
│   └── test/                         # integration.test.js, upsertReviews.test.js, regressions.test.js
├── AGENTS.md                          # Ponytail (lazy senior dev) working rules
├── SKILL.md                           # Reticle skill (setup/test modes for browser verification)
└── ClaudeInfo.md                      # This file
```

---

## 4. How to Run

```bash
# Install dependencies
npm install
cd backend && npm install && cd ..

# Start frontend (Vite dev server on port 5173)
npm run dev

# Start backend (Express on port 3001)
cd backend
cp .env.example .env   # Edit .env with your settings
node server.js          # Or: npm run dev (with nodemon)
```

**Environment Variables** (backend `.env`):
```
PORT=3001
DB_PATH=./reviewiq.db
JWT_SECRET=random-long-string          # REQUIRED in production (server refuses to boot without it)
GEMINI_API_KEY=...                     # Optional primary AI — free at aistudio.google.com/app/apikey
GROQ_API_KEY=...                       # Optional free fallback — console.groq.com/keys
HUGGINGFACE_API_KEY=...                # Optional second fallback
SYNC_ENCRYPTION_KEY=<64 hex chars>     # Required for review auto-sync config saves
FRONTEND_URL=http://localhost:5173
NODE_ENV=development                   # 'production' hides reset tokens, enables secure cookies
```

---

## 5. How to Test & Lint

```bash
npm test                    # Frontend Vitest suites (67 tests)
npm run lint                # ESLint (flat config) — must be clean before commit
npm run build               # Production build to dist/

npm run test:integration    # Backend node:test suites (smoke + dedup + regressions, :memory: SQLite)
```

Backend tests spin up the real Express app against an in-memory SQLite DB — no mocks for the DB layer.

---

## 6. Database Schema (SQLite)

**13 tables**, created automatically by `backend/db.js` on first query:

| Table | Purpose | Key Fields |
|-------|---------|------------|
| `users` | User accounts | id, email, password_hash, business_name, industry, subscription_tier, onboarding_complete |
| `businesses` | Multi-tenancy | id, owner_id (→users), name, industry, location |
| `business_members` | Team access | id, business_id, user_id, role (owner/admin/member), UNIQUE(business_id,user_id) |
| `reviews` | Customer reviews | id, business_id, raw_text, source, author_name, star_rating (CHECK 1-5), review_date, external_id, UNIQUE(business_id,source,external_id) |
| `ai_analyses` | AI results | id, review_id (**globally UNIQUE**), business_id, sentiment_score (CHECK 0-100), sentiment_label (CHECK positive/neutral/negative), themes/emotions (JSON TEXT) |
| `responses` | AI-generated responses | id, review_id, business_id, response_text, tone, status |
| `draft_queue` | Auto-responder queue | id, business_id, review_id, draft_text, status (pending/approved/rejected) |
| `chat_history` | Oracle chat logs | id, business_id, role, text |
| `password_resets` | Reset tokens | id, user_id (UNIQUE), token, expires_at, used |
| `sync_config` | Auto-sync setup | business_id UNIQUE, platform, api_key (encrypted), external_id, sync_interval_minutes |
| `briefing_config` | Scheduled briefings | business_id UNIQUE, enabled, frequency, time_of_day, day_of_week, email_to |
| `alert_config` | Sentiment alerts | business_id UNIQUE, threshold_score, webhook_url, email_to |
| `notifications` | In-app feed | business_id, type, title, body, read |

**Critical detail:** the `pool.query()` wrapper passes `$1`-style SQL through *unchanged* — `$1` is a valid SQLite named parameter — and binds `{1: value, 2: value}`. This means queries may reference `$n` multiple times (upserts, INSERT..SELECT guards). Do NOT "simplify" this back to `?` placeholder conversion; that broke every rereferencing query.

---

## 7. API Endpoints (Backend)

### Auth (`/api/auth`)
| Method | Endpoint | Notes |
|--------|----------|-------|
| POST | `/signup` | Creates user + default business + owner membership |
| POST | `/login` | Generic error message (anti-enumeration); returns camelCase user incl. `subscriptionTier` |
| POST | `/logout` | Clears cookie |
| GET | `/me` | Returns camelCase user (same shape as login!) |
| PUT | `/me` | Partial update incl. `subscriptionTier`; returns camelCase |
| POST | `/forgot-password` | Token stored + returned in JSON **only when NODE_ENV !== production** |
| POST | `/reset-password` | Validates JWT reset token vs password_resets table |

### Reviews (`/api/reviews`) — GET `/`, POST `/` (bulk, per-row sanitized), DELETE `/:id`, DELETE `/`
### Analyses (`/api/analyses`)
- GET `/` — themes/emotions returned as parsed arrays
- POST `/` — INSERT..SELECT gated on review ownership (cross-tenant writes rejected); normalizes label/score at boundary
- POST `/bulk` — filters to owned reviewIds first

### Gemini AI (`/api/gemini`) — POST `/analyze`, `/briefing`, `/draft`, `/chat`, `/custom`, `/recommendations`, `/test-key`
`/recommendations` is Agent 6 (AI Action Plan): turns stats + negative reviews into 3-5 concrete to-dos; the Dashboard renders it with an offline heuristic fallback when AI is unavailable.
### HuggingFace (`/api/huggingface`) — POST `/chat` (server-side key proxy)
### Businesses (`/api/businesses`) — full CRUD + members invite/role/remove
### Sync (`/api/sync`) — GET/POST `/config`, PUT `/config/:bid/toggle`, DELETE `/config/:bid`, POST `/trigger`
### Briefings (`/api/briefings`) — GET/POST `/config`, POST `/trigger` (scoped to caller's business only)
### Alerts (`/api/alerts`) — GET/POST `/config`
### Notifications (`/api/notifications`) — all authenticated: GET `/`, GET `/unread`, PUT `/:id/read`, PUT `/read-all`

---

## 8. AI Architecture

```
callGemini() → Gemini (if key) → Groq llama-3.3-70b (if key) → error
Frontend agents: backend proxy → [fallback] HuggingFace proxy → neutral sentinel result
```

Five agents: Analyst (`/analyze`), Executive Recon (`/briefing`), Drafter (`/draft`), Oracle (`/chat`), Custom Templates (`/custom`). The frontend `geminiService.withFallback()` wraps each; `unifiedAI` provides the HF fallback through the backend proxy (no client keys anywhere).

Scheduled briefings (`briefingService.runBriefings(businessId?)`) call `callGemini()` directly from `geminiClient.js` — they must NOT HTTP-call `/api/gemini/*` (that route requires auth cookies).

Sentiment labels/scores from any AI are normalized at `analyses.js` insert time because SQLite CHECK constraints reject anything outside `positive|neutral|negative` and 0–100.

---

## 9. Key Patterns & Conventions

### State Management
- **AuthContext**: JWT in localStorage `reviewiq_token`; user object is camelCase everywhere (backend guarantees this).
- **ReviewContext**: loads reviews+analyses from API per user; exposes CRUD + `getStats()/getHeatmapData()/getTrendData()`.

### Route Protection
- `PrivateRoute` / `PublicOnlyRoute` wrappers; `AppShell` adds Sidebar+Header.

### Styling (design system in `src/index.css`)
- Warm "paper" palette, DM Sans UI + Fraunces display serif.
- Light + dark themes via CSS custom properties under `[data-theme='dark']`; ThemeContext toggles the attribute.
- A block of legacy token aliases (`--bg-secondary`, `--accent`, `--danger`, `--text-muted`, …) maps older inline-style names onto the real palette. If you rename a core token, update aliases in one place.
- No Tailwind/CSS modules — global classes (.card/.btn/.badge/…) + inline styles referencing vars.
- Never hardcode hex colors in JSX; use `var(--…)` so dark mode works.

### Adding a New Page / Endpoint / AI Agent
See patterns in App.jsx (lazy route), Sidebar links array, `backend/routes/*` + `server.js` mount, and `geminiService.js` agents. Register any new interactive element in `src/reticle-dev.js` capabilities so `/reticle` can drive it.

---

## 10. Known Issues & Gotchas

1. **SQLite `$n` binding**: keep params as `$1..$n` and let `db.js` bind by name. Plain-`?` conversion silently breaks rereferences (see §6).
2. **`ai_analyses.review_id` is globally UNIQUE** — always scope analysis writes through the ownership-guarded endpoints; don't insert raw.
3. **jspdf-autotable v5**: use standalone `autoTable(doc, opts)` (already done in exportService.js); `doc.autoTable()` no longer exists.
4. **Better-sqlite3 coerces `undefined` binds to NULL** — partial-update `COALESCE($1, col)` pattern works.
5. **HuggingFace free tier** is rate-limited; failures fall back to neutral sentiment sentinels gracefully.
6. **AI responses are drafts** — the auto-responder queues for human approval; nothing is ever sent automatically.
7. **Reset-token flow has no email delivery yet** — in dev the token is returned in the response for convenience; wire SMTP before production use.
8. **Subscription tier is a demo toggle** (Settings → Upgrade to Pro persists it); no payment processor attached.
9. **Reticle**: `.reticle.json` exists; after `npm run dev`, `/reticle` runs Test mode over registered testids/signals. Restart opencode once after MCP config changes.

---

## 11. File Quick Reference

| File | Purpose | When to Edit |
|------|---------|-------------|
| `src/App.jsx` | Routes, providers, Toaster | Adding pages |
| `src/index.css` | Design system + themes | Changing colors/tokens/components |
| `src/context/AuthContext.jsx` | Auth state | Auth flow changes |
| `src/context/ReviewContext.jsx` | All review data + stats | Data logic |
| `src/services/api.js` | HTTP clients | New endpoints |
| `src/services/geminiService.js` | AI agents + fallback | AI behavior |
| `src/services/exportService.js` | PDF/Excel/CSV export | Export format |
| `src/services/voiceService.js` | Speech I/O | Voice features |
| `backend/db.js` | Schema + pool wrapper | Tables/queries |
| `backend/server.js` | Middleware, rate limits, crons | Server config |
| `backend/routes/*.js` | Endpoints | API changes |
| `backend/services/geminiClient.js` | Shared Gemini calls | AI provider changes |
| `backend/test/regressions.test.js` | Fixed-bug regression suite | Run after backend edits |
| `AGENTS.md` | Ponytail rules — always follow | — |
| `SKILL.md` | Reticle usage | — |

---

## 12. Commands Cheat Sheet

```bash
npm run dev               # Vite dev server (5173)
npm run build             # Production build
npm test                  # Frontend tests
npm run lint              # ESLint
npm run test:integration  # Backend node --test suite

# Backend
cd backend && npm run dev # nodemon
npm start                 # production

# Deploy (single container — API + SPA on PORT)
docker build -t reviewiq .
docker run -p 3001:3001 -e JWT_SECRET=... -v reviewiq-data:/data reviewiq
# Or: Render → New → Blueprint (render.yaml)
```

---

## 13. Security Notes

- JWT in httpOnly cookie AND Authorization header; bcryptjs (12 rounds)
- Rate limits: 300 req/15min general (skips `/api/health`), 20/15min auth, 30/hr AI, 10/hr sync; `trust proxy` set for reverse-proxy deployments
- CORS locked to FRONTEND_URL; Helmet headers
- Sync API keys AES-encrypted at rest; webhook URLs masked in GET responses
- Password-reset tokens never leave the server in production; login errors are generic (no account enumeration)
- Cross-tenant protection: analyses upserts verify review ownership; briefings trigger scoped to caller's business; notifications require auth + membership resolution

---

*This document was regenerated after the security/bug-fix pass and UI overhaul. Update it when making significant architectural changes.*
