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
7. **Shows trends** — 6+ charts: sentiment over time, rating distribution, emotion cloud, theme frequency
8. **Generates executive briefings** — AI-written daily summaries of review health
9. **Exports reports** — PDF (professional C-suite format) and CSV/Excel raw data exports
10. **Multi-business support** — users can create/switch between businesses with team access

---

## 2. Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Frontend | React | 19.2.4 |
| Build Tool | Vite | 8.0.1 |
| Routing | react-router-dom | 7.13.2 |
| Charts | Recharts | 3.8.1 |
| PDF Export | jsPDF + jspdf-autotable | 4.2.1 / 5.0.8 |
| CSV Parsing | PapaParse | 5.5.3 |
| Spreadsheets | xlsx | 0.18.5 |
| Notifications | react-hot-toast | 2.6.0 |
| Backend | Express.js | 4.18.2 |
| Database | SQLite (better-sqlite3) | 12.11.1 |
| Auth | JWT + bcryptjs + cookie-parser | 9.0.2 / 2.4.3 / 1.4.6 |
| Security | Helmet + CORS + express-rate-limit | 7.1.0 / 2.8.5 / 7.1.5 |
| AI Primary | Google Gemini 1.5 Flash | via backend proxy |
| AI Fallback | HuggingFace Free Tier | direct from browser |
| Testing | Vitest + @testing-library/react + jsdom | 4.1.9 / 16.3.2 / 29.1.1 |
| Linting | ESLint + react-hooks + react-refresh | 9.39.4 / 7.0.1 / 0.5.2 |

---

## 3. Directory Structure

```
AI Customer Review Analyzer AG/
├── src/                              # Frontend (React)
│   ├── App.jsx                       # Root component — Router, Auth, Review providers
│   ├── main.jsx                      # Entry point
│   ├── index.css                     # Global dark glassmorphic design system
│   ├── pages/                        # 16 page components (all lazy-loaded):
│   │   ├── Landing.jsx               # Public landing page
│   │   ├── Login.jsx                 # Email/password login
│   │   ├── Signup.jsx                # Account creation
│   │   ├── ForgotPassword.jsx        # Password reset request
│   │   ├── ResetPassword.jsx         # Password reset form
│   │   ├── Onboarding.jsx            # 4-step wizard for new users
│   │   ├── Dashboard.jsx             # Main dashboard with charts & stats
│   │   ├── UploadReviews.jsx         # Paste text or CSV import
│   │   ├── ReviewExplorer.jsx        # Browse/search/filter all reviews
│   │   ├── Trends.jsx                # 6+ charts: sentiment, ratings, emotions
│   │   ├── AutoResponder.jsx         # AI drafts responses for critical reviews
│   │   ├── ReviewChat.jsx            # AI Oracle — RAG chat with review data
│   │   ├── ResponseGenerator.jsx     # Manual AI response composer
│   │   ├── CustomAnalysis.jsx        # Domain-specific analysis templates
│   │   ├── Reports.jsx               # PDF/CSV/Excel export
│   │   └── Settings.jsx              # Profile, API key, subscription, data backup
│   ├── components/
│   │   ├── Layout/
│   │   │   ├── Sidebar.jsx           # Navigation sidebar (responsive)
│   │   │   └── Header.jsx            # Top header bar
│   │   ├── UI/
│   │   │   ├── Modal.jsx             # Reusable modal component
│   │   │   ├── StatCard.jsx          # Stats display card
│   │   │   ├── SentimentBadge.jsx    # Color-coded sentiment label
│   │   │   ├── ThemeChip.jsx         # Theme tag chip
│   │   │   ├── SkeletonCard.jsx      # Loading skeleton
│   │   │   ├── EmptyState.jsx        # Empty state placeholder
│   │   │   ├── CommandPalette.jsx    # Cmd+K command palette
│   │   │   ├── KeyboardShortcuts.jsx # Keyboard shortcut handler + modal
│   │   │   └── StatusComponents.jsx  # Status indicators
│   │   ├── BriefingScheduler.js       # Backend briefing scheduler (used by cron)
│   │   ├── BusinessSwitcher.jsx      # Multi-business switching
│   │   └── ErrorBoundary.jsx         # React error boundary
│   ├── context/
│   │   ├── AuthContext.jsx            # Auth state (JWT, login/signup/logout)
│   │   └── ReviewContext.jsx          # Review data state + all CRUD operations
│   ├── hooks/
│   │   └── useDebounce.js            # Debounce hook
│   ├── services/
│   │   ├── api.js                    # HTTP client (authAPI, reviewsAPI, analysesAPI, geminiAPI, businessesAPI)
│   │   ├── geminiService.js          # 5 AI agents with retry/caching + HuggingFace fallback
│   │   ├── unifiedAI.js              # Multi-provider abstraction (Gemini → HuggingFace → fallback)
│   │   ├── huggingface.js            # HuggingFace Inference API client
│   │   ├── voiceService.js           # Voice input support
│   │   ├── briefingScheduler.js      # Executive briefing scheduling
│   │   └── exportService.js          # PDF/CSV/Excel export
│   ├── styles/
│   │   └── responsive.js             # Responsive style injection
│   └── test/
│       ├── setup.js                  # Vitest setup (localStorage mock, crypto, fetch)
│       ├── components/               # UI component tests
│       └── services/                 # Service tests
├── backend/                          # Express.js API server
│   ├── server.js                     # Express app (port 3001), middleware, routes
│   ├── db.js                         # SQLite database (better-sqlite3), schema creation
│   ├── migrate.js                    # Database migration script
│   ├── schema.sql                    # Full PostgreSQL schema (reference)
│   ├── routes/
│   │   ├── auth.js                   # POST /signup, /login, /logout, GET /me, PUT /me, POST /forgot-password, /reset-password
│   │   ├── reviews.js                # GET /, POST /, DELETE /:id, DELETE / (all)
│   │   ├── analyses.js               # GET /, POST /, POST /bulk
│   │   ├── gemini.js                 # POST /analyze, /briefing, /draft, /chat, /custom, /test-key
│   │   └── businesses.js             # GET /, POST /, PUT /:id, GET /:id/members, POST /:id/invite, PUT /:id/members/:userId, DELETE /:id/members/:userId, DELETE /:id
│   ├── middleware/
│   │   ├── validation.js             # Request validation
│   │   └── logger.js                 # Request/error logging
│   ├── tests/
│   │   └── integration.test.js       # Full-stack integration test
│   └── .env                          # Environment config (not committed)
├── eslint.config.js                  # ESLint config (flat config format)
├── vite.config.js                    # Vite + Vitest config
├── package.json                      # Frontend dependencies
├── backend/package.json              # Backend dependencies
└── dist/                             # Build output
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
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
GEMINI_API_KEY=your-gemini-api-key-here    # Optional — HuggingFace works without it
FRONTEND_URL=http://localhost:5173
NODE_ENV=development
```

---

## 5. How to Test & Lint

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run lint
npm run lint

# Run build
npm run build

# Run backend integration tests (requires backend running)
cd backend && node tests/integration.test.js
```

**Test configuration** (`vite.config.js`):
- Environment: jsdom
- Setup file: `src/test/setup.js` (mocks localStorage, crypto, fetch, navigator.clipboard)
- Vitest globals enabled (describe, it, expect, vi available without import)
- Excludes: `backend/**`, `node_modules/**`

**Note**: Some tests in `.mimocode/node_modules/zod/` fail due to missing dependencies — these are third-party test files, not project tests.

---

## 6. Database Schema (SQLite in production)

**8 tables** (created automatically by `backend/db.js`):

| Table | Purpose | Key Fields |
|-------|---------|------------|
| `users` | User accounts | id, email, password_hash, business_name, industry, subscription_tier, onboarding_complete |
| `businesses` | Multi-tenancy | id, owner_id (→users), name, industry, location |
| `business_members` | Team access | id, business_id (→businesses), user_id (→users), role (owner/admin/member) |
| `reviews` | Customer reviews | id, business_id (→businesses), raw_text, source, author_name, star_rating, review_date |
| `ai_analyses` | AI analysis results | id, review_id (→reviews), business_id (→businesses), sentiment_score (0-100), sentiment_label (positive/neutral/negative), themes (JSON), emotions (JSON) |
| `responses` | AI-generated responses | id, review_id (→reviews), business_id (→businesses), response_text, tone, status (draft/approved/sent) |
| `draft_queue` | Auto-responder queue | id, business_id (→businesses), review_id (→reviews), draft_text, tone, status (pending/approved/rejected) |
| `chat_history` | AI Oracle chat logs | id, business_id (→businesses), role (user/assistant), text |
| `password_resets` | Password reset tokens | id, user_id (→users), token, expires_at, used |

**Note**: The actual database is SQLite (using `better-sqlite3`). The `schema.sql` file contains the PostgreSQL version as reference. The SQLite schema is created inline in `backend/db.js`.

---

## 7. API Endpoints (Backend)

### Auth (`/api/auth`)
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/signup` | No | Create account + default business |
| POST | `/login` | No | Login, returns JWT |
| POST | `/logout` | Yes | Clear token cookie |
| GET | `/me` | Yes | Get current user + business |
| PUT | `/me` | Yes | Update user profile |
| POST | `/forgot-password` | No | Send reset token |
| POST | `/reset-password` | No | Reset password with token |

### Reviews (`/api/reviews`)
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/` | Yes | Get all reviews for user's business |
| POST | `/` | Yes | Add reviews (bulk) |
| DELETE | `/:id` | Yes | Delete single review |
| DELETE | `/` | Yes | Delete all reviews + analyses + responses |

### Analyses (`/api/analyses`)
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/` | Yes | Get all analyses |
| POST | `/` | Yes | Add/update analysis (upsert by review_id) |
| POST | `/bulk` | Yes | Bulk add analyses |

### Gemini AI (`/api/gemini`)
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/analyze` | Yes | Batch sentiment analysis |
| POST | `/briefing` | Yes | Generate executive briefing |
| POST | `/draft` | Yes | Draft response to review |
| POST | `/chat` | Yes | AI Oracle RAG chat |
| POST | `/custom` | Yes | Custom template analysis |
| POST | `/test-key` | Yes | Test API key validity |

### Businesses (`/api/businesses`)
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/` | Yes | List user's businesses |
| POST | `/` | Yes | Create business |
| PUT | `/:id` | Yes | Update business |
| GET | `/:id/members` | Yes | List team members |
| POST | `/:id/invite` | Yes | Invite member |
| PUT | `/:id/members/:userId` | Yes | Update member role |
| DELETE | `/:id/members/:userId` | Yes | Remove member |
| DELETE | `/:id` | Yes | Delete business (owner only) |

---

## 8. AI Architecture (5 Agents)

The app uses a **multi-provider fallback system**:

```
Frontend Request → Backend Proxy (Gemini) → HuggingFace (Free Tier) → Neutral Fallback
```

### Agent 1: The Analyst (`/api/gemini/analyze`)
- **Purpose**: Batch sentiment analysis of reviews
- **Input**: Array of review texts + industry
- **Output**: `{ analyses: [{ sentimentScore, sentimentLabel, themes, emotions }] }`
- **Model**: Gemini 1.5 Flash / DeepSeek R1 (HuggingFace)

### Agent 2: The Executive Recon (`/api/gemini/briefing`)
- **Purpose**: Generate 2-3 sentence daily executive briefing
- **Input**: Stats (total, avgScore, negative count, top themes) + recent review texts
- **Output**: `{ briefing: "Good morning/afternoon..." }`
- **Model**: Gemini 1.5 Flash / Llama 3.1 (HuggingFace)

### Agent 3: The Drafter (`/api/gemini/draft`)
- **Purpose**: Draft response to a specific review
- **Input**: reviewText, tone, businessName, industry
- **Output**: `{ draft: "Thank you for your feedback..." }`
- **Model**: Gemini 1.5 Flash / Mistral 7B (HuggingFace)

### Agent 4: The Oracle (`/api/gemini/chat`)
- **Purpose**: RAG-based chat with review data
- **Input**: query, recent reviews, chat history
- **Output**: `{ response: "Based on your reviews..." }`
- **Model**: Gemini 1.5 Flash / DeepSeek R1 (HuggingFace)

### Agent 5: Custom Analysis (`/api/gemini/custom`)
- **Purpose**: Domain-specific template analysis
- **Input**: reviewText, template, industry
- **Output**: `{ result: { summary, score, findings, recommendations } }`
- **Model**: Gemini 1.5 Flash / Llama 3.1 (HuggingFace)

### HuggingFace Free Models
| Model | ID | Best For |
|-------|-----|----------|
| DeepSeek R1 | `deepseek-ai/DeepSeek-R1` | Reasoning, analysis |
| Llama 3.1 | `meta-llama/Llama-3.1-8B-Instruct` | General chat, structured output |
| Mistral 7B | `mistralai/Mistral-7B-Instruct-v0.3` | Creative writing, drafting |
| Phi-3 Mini | `microsoft/Phi-3-mini-128k-instruct` | Code, technical |
| Qwen 2.5 | `Qwen/Qwen2.5-7B-Instruct` | Multilingual |

---

## 9. Key Patterns & Conventions

### State Management
- **AuthContext** (`src/context/AuthContext.jsx`): JWT-based auth, stores token in localStorage as `reviewiq_token`, user state includes business_id, businessName, industry, subscriptionTier
- **ReviewContext** (`src/context/ReviewContext.jsx`): All review data, loaded from backend API on auth. Provides: reviews, analyses, responses, chatHistory, draftQueue, executiveBriefing, plus CRUD methods and computed stats

### Data Flow
```
User Action → Context Method → Backend API → SQLite → Response → Context Update → React Re-render
```

### Route Protection
- `PrivateRoute`: Wraps authenticated pages, redirects to `/login` if not logged in
- `PublicOnlyRoute`: Wraps auth pages, redirects to `/dashboard` if already logged in
- `AppShell`: Adds sidebar + header layout to protected pages

### Component Conventions
- All page components are in `src/pages/` and are lazy-loaded via `React.lazy()`
- Shared UI components are in `src/components/UI/`
- Layout components (Sidebar, Header) are in `src/components/Layout/`
- Context providers export custom hooks: `useAuth()`, `useReviews()`

### Styling
- Dark glassmorphic design system defined in `src/index.css`
- CSS custom properties (e.g., `var(--teal)`, `var(--bg-primary)`, `var(--border)`)
- Responsive styles injected via `src/styles/responsive.js`
- No CSS modules or Tailwind — all inline styles + global CSS classes

### API Communication
- Frontend HTTP client: `src/services/api.js` — exports `authAPI`, `reviewsAPI`, `analysesAPI`, `geminiAPI`, `businessesAPI`
- All API calls go through the backend proxy (never direct to AI providers from frontend)
- Auth: JWT token in cookie + Authorization header

---

## 10. Adding a New Feature

### Adding a New Page
1. Create `src/pages/YourPage.jsx`
2. Add lazy import in `src/App.jsx`: `const YourPage = lazy(() => import('./pages/YourPage'));`
3. Add route in `AppRoutes`: `<Route path="/your-page" element={<PrivateRoute><AppShell><YourPage/></AppShell></PrivateRoute>}/>`
4. Add nav link in `src/components/Layout/Sidebar.jsx` `links` array

### Adding a New API Endpoint
1. Create route in `backend/routes/yourroute.js`
2. Import and mount in `backend/server.js`: `app.use('/api/your-route', yourRoutes)`
3. Add frontend API client in `src/services/api.js`

### Adding a New AI Agent
1. Add backend endpoint in `backend/routes/gemini.js`
2. Add frontend service function in `src/services/geminiService.js` (with `withFallback` wrapper)
3. Add task model mapping in `src/services/unifiedAI.js` `TASK_MODELS`

### Adding a New Database Table
1. Add CREATE TABLE to `backend/db.js` (inline SQL)
2. Add CRUD routes in `backend/routes/`
3. Add frontend API client and context methods

---

## 11. Known Issues & Gotchas

1. **Backend uses SQLite, not PostgreSQL**: The `schema.sql` is PostgreSQL reference, but `db.js` creates SQLite tables inline. The `pool.query()` wrapper converts `$1` placeholders to `?` for SQLite.

2. **Test failures in `.mimocode/`**: Some zod test files in `.mimocode/node_modules/` fail — these are third-party, not project tests.

3. **Build chunk sizes**: The main bundle is ~700KB. Consider code splitting if performance is critical.

4. **HuggingFace free tier**: Rate limited. The app handles this gracefully with fallback to neutral sentiment.

5. **localStorage persistence**: Review data is synced to backend but also cached in localStorage keys: `v3_reviews`, `v3_analyses`, `v3_responses`, `v3_chatHistory`, `v3_draftQueue`, `v3_execBrief`.

6. **No dark/light theme toggle**: The design is dark-only glassmorphic. Adding light mode requires changing all CSS custom properties.

7. **AI responses are drafts**: The auto-responder queues responses for human approval — they are never sent automatically.

---

## 12. File Quick Reference

| File | Purpose | When to Edit |
|------|---------|-------------|
| `src/App.jsx` | Routes, providers, layout | Adding pages, changing route structure |
| `src/context/AuthContext.jsx` | Auth state, login/signup/logout | Changing auth flow, adding user fields |
| `src/context/ReviewContext.jsx` | All review data + CRUD | Adding data types, changing stats logic |
| `src/services/api.js` | HTTP client for all APIs | Adding API endpoints |
| `src/services/geminiService.js` | AI agent orchestration | Changing AI behavior, adding agents |
| `src/services/huggingface.js` | HuggingFace provider | Changing HuggingFace models |
| `src/services/unifiedAI.js` | Multi-provider abstraction | Changing provider fallback logic |
| `src/services/exportService.js` | PDF/CSV/Excel export | Changing export format/content |
| `src/index.css` | Global styles + design system | Changing colors, spacing, typography |
| `src/components/Layout/Sidebar.jsx` | Navigation | Adding/removing nav items |
| `backend/server.js` | Express app setup | Adding middleware, routes |
| `backend/db.js` | Database schema + connection | Adding tables, changing queries |
| `backend/routes/auth.js` | Auth endpoints | Changing auth logic |
| `backend/routes/gemini.js` | AI proxy endpoints | Changing AI behavior server-side |
| `eslint.config.js` | Linting rules | Changing lint config |

---

## 13. Commands Cheat Sheet

```bash
# Frontend
npm run dev              # Start Vite dev server (port 5173)
npm run build            # Production build to dist/
npm run preview          # Preview production build
npm run test             # Run all tests
npm run test:watch       # Run tests in watch mode
npm run lint             # Run ESLint

# Backend
cd backend
npm run dev              # Start with nodemon (auto-restart)
npm start                # Start production
npm run migrate          # Run database migration
npm run seed             # Seed sample data
npm run test:integration # Run integration tests (requires running server)
```

---

## 14. Security Notes

- JWT tokens stored in httpOnly cookies (not accessible via JavaScript)
- Passwords hashed with bcryptjs (12 rounds)
- Rate limiting: 100 req/15min general, 20 req/15min auth, 30 req/hr AI
- CORS configured for frontend URL only
- Helmet.js for HTTP security headers
- API keys never exposed to frontend (proxied through backend)
- Environment variables in `backend/.env` (never committed)

---

*This document was generated by analyzing the ReviewIQ codebase. Update it when making significant architectural changes.*
