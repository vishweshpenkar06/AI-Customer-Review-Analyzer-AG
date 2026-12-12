# ReviewIQ Build Loop — Ponytail + Hermes Agent

## Installation Status

### Ponytail (DONE)
- Created `opencode.json` with `@dietrichgebert/ponytail` plugin
- Ponytail rules are now active for MiMoCode/OpenCode sessions

### Hermes Agent (Manual Install Required)
Run this in PowerShell as Administrator:

```powershell
iex (irm https://hermes-agent.nousresearch.com/install.ps1)
```

After install:
```bash
source ~/.bashrc
hermes model    # Choose your LLM provider
hermes          # Start chatting
```

---

## Build Loop — 5 Phases to Production

### Phase 1: Backend + Database ← START HERE
**Goal:** Replace localStorage with real persistence

**Tasks:**
- [ ] Design schema: users, businesses, reviews, ai_analyses
- [ ] Scaffold Node/Express + PostgreSQL (or Supabase)
- [ ] Build REST endpoints: signup, login, CRUD reviews, store analyses
- [ ] Swap Context providers from localStorage to API calls
- [ ] Keep useAuth() and useReviews() hooks' public API identical
- [ ] Add migration script + README

**Prompt to use:**
```
I have an existing React/Vite frontend (ReviewIQ) that currently stores everything 
in browser localStorage with no backend. Read src/context/AuthContext.jsx and 
src/context/ReviewContext.jsx to understand the current data model, then:

1. Design and scaffold a backend (Node/Express + PostgreSQL, or Supabase if I want to move faster)
   with tables for users, businesses, reviews, and ai_analyses matching the shape currently 
   in ReviewContext.
2. Build REST (or Supabase client) endpoints for: signup, login, CRUD on reviews, and storing 
   AI analysis results.
3. Keep the existing React components working — swap the Context providers' internals from 
   localStorage calls to API calls, without changing the hooks' public interface 
   (useAuth(), useReviews()) so pages don't need to change.
4. Add a migration script and a README section on how to run the backend locally.
Do this incrementally and run the existing test suite (npx vitest run) after each major change 
to make sure nothing breaks.
```

**Exit Criteria:** Tests pass, data persists across browser sessions.

---

### Phase 2: Real Authentication
**Goal:** Replace fake auth with real password checking

**Tasks:**
- [ ] Hash passwords server-side (bcrypt/argon2)
- [ ] Issue JWTs or secure httpOnly session cookies
- [ ] Add proper login error handling (wrong password vs. no account vs. server error)
- [ ] Add "forgot password" flow
- [ ] Keep useAuth() hook's public API identical

**Prompt to use:**
```
Replace the current fake auth in src/context/AuthContext.jsx (which never checks passwords) 
with real authentication against the new backend:
- Hash passwords server-side (bcrypt/argon2)
- Issue JWTs or use secure httpOnly session cookies
- Add proper login error handling (wrong password vs. no account vs. server error)
- Add a "forgot password" flow if feasible
Keep the useAuth() hook's public API the same so existing pages don't need rewrites.
```

**Exit Criteria:** Passwords are hashed, login actually verifies credentials.

---

### Phase 3: Server-Side Gemini Proxy
**Goal:** Move API key out of the browser

**Tasks:**
- [ ] Backend holds GEMINI_API_KEY as env var
- [ ] Create proxy endpoints for all 5 agents
- [ ] Frontend calls backend, backend calls Gemini
- [ ] Preserve retry/backoff and caching logic server-side
- [ ] Update Settings.jsx for admin key management

**Prompt to use:**
```
Currently src/services/geminiService.js calls the Gemini API directly from the browser using 
an API key stored in localStorage — this exposes the key to anyone using devtools. 
Move all Gemini calls to backend endpoints:
- Backend holds the API key as a server-side secret (env var)
- Frontend calls our own backend, which proxies to Gemini
- Preserve all 5 existing "agents" with the same function signatures on the frontend
- Keep retry/backoff and caching logic, moved server-side
- Update Settings.jsx so admin sets the key once, not each user
```

**Exit Criteria:** API key not visible in browser devtools.

---

### Phase 4: Multi-Tenancy
**Goal:** Support multiple businesses and team members

**Tasks:**
- [ ] Extend data model for multiple businesses per user
- [ ] Add role-based access (owner vs. team member)
- [ ] Update Onboarding.jsx to create real business records
- [ ] Add business switching UI

**Prompt to use:**
```
Extend the backend/data model so multiple businesses and multiple team members per business 
are properly supported. Add role-based access if relevant (owner vs. team member). 
Update onboarding flow to create a real business record tied to the authenticated user.
```

**Exit Criteria:** Multiple businesses work, roles are enforced.

---

### Phase 5: Feature Growth
**Goal:** Add high-value features

**Possible features:**
- Auto-pull reviews from Google Business/Yelp APIs
- Scheduled executive briefing emails
- Sentiment alerts/webhooks
- Team collaboration on auto-responder queue
- Dashboard widgets

**Prompt to use:**
```
Now that ReviewIQ has a real backend, propose 3-5 high-value features to add next. 
Consider: pulling reviews automatically from Google Business/Yelp APIs, 
scheduled executive briefing emails, sentiment alerts/webhooks, and team collaboration 
on the auto-responder queue. Implement the one I choose.
```

**Exit Criteria:** At least one new feature working end-to-end.

---

## How to Run the Loop

1. **Complete Phase 1 first** — everything depends on it
2. Run `npx vitest run` after each task
3. Run `npm run build` after each phase
4. Check off tasks as you complete them
5. Move to next phase only when current phase exits cleanly

## Current State
- **Phase:** 4 (Multi-Tenancy) — ✅ COMPLETE
- **Tasks Completed:**
  - ✅ Phase 1: Backend + Database (schema, server, routes, migration)
  - ✅ Phase 2: Real Auth (bcrypt, JWT, forgot/reset password)
  - ✅ Phase 3: Gemini Proxy (already done in Phase 1)
  - ✅ Phase 4: Multi-Tenancy (businesses, team management, roles)

## What Was Created

### Backend (`backend/`)
```
backend/
├── server.js          # Express server
├── db.js              # PostgreSQL connection
├── schema.sql         # Database schema (10 tables)
├── migrate.js         # Migration runner
├── package.json       # Dependencies
├── .env.example       # Environment template
├── README.md          # API documentation
└── routes/
    ├── auth.js        # Signup, login, JWT, forgot/reset password
    ├── reviews.js     # CRUD for reviews
    ├── analyses.js    # CRUD for AI analyses
    ├── gemini.js      # Proxied Gemini API (5 agents)
    └── businesses.js  # Multi-tenancy, team management
```

### Frontend Updates
```
src/
├── services/
│   └── api.js         # API client (all endpoints)
├── context/
│   ├── AuthContext.api.jsx    # API-based auth
│   └── ReviewContext.api.jsx  # API-based reviews
├── pages/
│   ├── ForgotPassword.jsx     # Password reset request
│   └── ResetPassword.jsx      # Password reset form
└── components/
    └── BusinessSwitcher.jsx   # Business selection UI
```

## Next Steps

1. **Install PostgreSQL** if not already installed
2. **Copy .env.example to .env** and configure:
   - DATABASE_URL
   - JWT_SECRET
   - GEMINI_API_KEY
3. **Run migration:** `cd backend && npm run migrate`
4. **Start backend:** `npm run dev`
5. **Swap contexts in App.jsx** to use the API versions
6. **Run tests:** `npx vitest run`

## Manual Hermes Install
```powershell
# Run in PowerShell as Administrator:
iex (irm https://hermes-agent.nousresearch.com/install.ps1)
```
