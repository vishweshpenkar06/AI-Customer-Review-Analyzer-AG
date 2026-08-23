# ReviewIQ — AI Customer Review Analyzer

Turn customer reviews into business intelligence. Analyze sentiment, extract insights, spot trends, and generate AI responses — all powered by Google Gemini.

## Features

- **AI Sentiment Analysis** — Classify reviews as positive/neutral/negative with confidence scores
- **Theme & Emotion Extraction** — Discover what topics and emotions customers mention most
- **AI Action Plan** — One click turns negative reviews into 3–5 concrete weekly fixes with impact ratings
- **AI Response Generator** — Get tone-matched responses (Professional, Friendly, Apologetic, Grateful)
- **Auto-Responder Queue** — AI pre-drafts responses for critical reviews; approve or reject
- **Custom Analysis Templates** — Domain-specific prompts for delivery speed, quality, hygiene, etc.
- **Interactive AI Oracle** — Ask natural language questions about your review data (RAG)
- **Trend Analysis** — 6+ charts: sentiment over time, rating distribution, emotion cloud, theme frequency
- **Executive Briefing** — Scheduled daily/weekly AI-generated summaries emailed to business owners
- **Auto-Sync Reviews** — Pull reviews automatically from Google Business Profile or Yelp Fusion
- **Sentiment Alerts** — Slack webhook + email notifications when negative reviews arrive
- **Multi-Tenancy** — Business roles (owner/admin/member) with shared access
- **PDF & CSV Export** — Professional C-suite briefings or raw data exports
- **Command Palette** — Navigate instantly with Cmd+K
- **CSV Import** — Drag-and-drop CSV with auto column detection

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19 + Vite 8 |
| Backend | Express.js + better-sqlite3 |
| AI | Google Gemini 1.5 Flash → Groq (Llama 3.3) → HuggingFace fallback chain |
| Auth | bcrypt + JWT (httpOnly cookies) |
| Charts | Recharts |
| PDF | jsPDF |
| CSV | PapaParse |
| Styling | Custom light/dark "warm paper" design system (DM Sans + Fraunces) |

## Free API Keys (all tiers are free — no credit card, no trial)

The app runs without any key (neutral fallbacks), but these unlock the full AI:

| Key | Get it from | Covers |
|-----|-------------|--------|
| `GEMINI_API_KEY` | [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey) | Primary AI — analysis, briefings, drafts, chat, action plans |
| `GROQ_API_KEY` | [console.groq.com/keys](https://console.groq.com/keys) | Automatic free fallback when Gemini is unavailable/rate-limited |
| `HUGGINGFACE_API_KEY` | [hf.co/settings/tokens](https://hf.co/settings/tokens) | Second fallback (browser-side Oracle chat) |

## Getting Started

### Prerequisites

- Node.js 18+
- A [Google Gemini API key](https://aistudio.google.com/app/apikey)

### Quick Start

```bash
npm install
cd backend && npm install
cp backend/.env.example backend/.env   # edit with your keys
cd ..
npm run dev
```

1. Sign up for a free account
2. Go to **Settings → API Key** and enter your Gemini API key (or set `GEMINI_API_KEY` in `backend/.env`)
3. Upload reviews via paste or CSV
4. Explore your dashboard, trends, and AI insights

### Backend Environment Variables

Set these in `backend/.env` (copy from `backend/.env.example`):

| Variable | Required | Description |
|----------|----------|-------------|
| `JWT_SECRET` | Yes (prod) | Random string for JWT signing (required in production) |
| `GEMINI_API_KEY` | No | Primary AI — free at aistudio.google.com/app/apikey |
| `GROQ_API_KEY` | No | Free fallback AI — console.groq.com/keys |
| `HUGGINGFACE_API_KEY` | No | Second fallback for AI |
| `SYNC_ENCRYPTION_KEY` | No | 32-byte hex key for encrypting API keys at rest |
| `SMTP_HOST` | No | SMTP server for briefing/alert emails |
| `SMTP_PORT` | No | SMTP port (default 587) |
| `SMTP_USER` | No | SMTP username |
| `SMTP_PASS` | No | SMTP password |
| `SMTP_FROM` | No | From address for emails |

## Deployment

**One container serves everything** — the Express backend hosts the built frontend, so a single free-tier web service covers API + app.

### Docker
```bash
docker build -t reviewiq .
docker run -p 3001:3001 -e JWT_SECRET=change-me -e GEMINI_API_KEY=xxx -v reviewiq-data:/data reviewiq
# App + API on http://localhost:3001
```

### Render.com (free)
1. Push this repo to GitHub
2. Render → **New → Blueprint** → select the repo (uses `render.yaml`)
3. Paste your free `GEMINI_API_KEY` when prompted — done

> ponytail note: free tiers without persistent disks reset SQLite on redeploy. Attach a disk/volume (Render paid, Fly.io free allowance) or point `DB_PATH` at managed storage for durable data.

### Auto-Sync Reviews

1. Go to **Settings → Review Sync**
2. Select Google or Yelp
3. Enter your API key and Place/Business ID
4. Reviews are synced automatically every hour (configurable)

### Scheduled Briefings

1. Go to **Settings → Briefings**
2. Enable and set frequency (daily/weekly) and time
3. Briefings are emailed to the business owner via SMTP

### Sentiment Alerts

1. Go to **Settings → Alerts**
2. Enable and set the sentiment threshold (default: score ≤ 30)
3. Add a Slack webhook URL and/or email recipient
4. Alerts fire when new negative reviews are analyzed

## Testing

```bash
# Frontend unit tests (Vitest)
npm test

# Backend integration tests (Node built-in test runner)
npm run test:integration

# Lint
npm run lint
```

## Project Structure

```
backend/
  server.js              # Express app (routes, crons, middleware)
  db.js                  # SQLite schema + pool wrapper
  routes/                # auth, reviews, analyses, gemini, sync, briefings, alerts
  services/              # reviewSync, briefingService, alertService, crypto
  middleware/             # logger, validation
  test/                  # Backend integration + unit tests

src/
  pages/                 # 13 page components (lazy-loaded)
  components/            # Layout + UI + BusinessSwitcher
  context/               # AuthContext + ReviewContext + ThemeContext
  services/              # api.js, geminiService.js, unifiedAI.js
  hooks/                 # useDebounce
  test/                  # Frontend unit tests (Vitest)
```

## License

MIT
