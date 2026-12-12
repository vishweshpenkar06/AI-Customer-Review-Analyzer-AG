# ReviewIQ — Phase 0 audit

Audited against `docs/MASTERPLAN.md`. Baseline before changes: lint clean, 67 frontend tests, 21 backend tests, production build OK.

## Stack

- Frontend: React 19, Vite 8, React Router, Recharts, react-hot-toast, PapaParse, jsPDF, xlsx.
- Backend: Express 4, better-sqlite3 (SQLite), JWT in httpOnly cookie, bcryptjs, helmet, express-rate-limit, nodemailer.
- AI: server-side Gemini → Groq fallback (`backend/services/geminiClient.js`). HuggingFace is a separate optional proxy (`backend/routes/huggingface.js`).
- Deployment: one Docker image, Express serves `dist/`; Render blueprint (`render.yaml`).

## Backend routes

| Area | Routes |
|---|---|
| Auth | `POST /auth/signup`, `/login`, `/logout`, `/forgot-password`, `/reset-password`; `GET/PUT /auth/me` |
| Businesses | `GET/POST /businesses`; `PUT/DELETE /businesses/:id`; `GET /businesses/:id/members`; `POST /businesses/:id/invite`; `PUT/DELETE /businesses/:id/members/:userId` |
| Reviews | `GET/POST /reviews`; `DELETE /reviews`, `/reviews/:id` |
| Analyses | `GET/POST /analyses`; `POST /analyses/bulk` |
| AI | `POST /gemini/analyze`, `/briefing`, `/draft`, `/chat`, `/custom`, `/recommendations`, `/test-key`; `POST /huggingface/chat` |
| Sync | `GET/POST /sync/config`; `PUT /sync/config/:businessId/toggle`; `DELETE /sync/config/:businessId`; `POST /sync/trigger` |
| Briefings | `GET/POST /briefings/config`; `POST /briefings/trigger` |
| Alerts | `GET/POST /alerts/config` |
| Notifications | `GET /notifications`; `GET /notifications/unread`; `PUT /notifications/:id/read`; `PUT /notifications/read-all` |
| Ops | `GET /health` |

All business-scoped routes check membership; mutations generally check owner/admin. No zod validation yet (manual checks only).

## Frontend routes

`/` Landing · `/login` · `/signup` · `/forgot-password` · `/reset-password/:token` · `/onboarding` · `/dashboard` · `/upload` · `/explore` · `/trends` · `/chat` · `/respond` · `/generate` · `/analyze` · `/reports` · `/settings`.

13 lazy pages behind an authenticated shell; desktop sidebar becomes a drawer under 768px. No bottom tab bar yet.

## Database (SQLite)

`users`, `businesses`, `business_members`, `reviews`, `ai_analyses`, `responses`, `draft_queue`, `chat_history`, `password_resets`, `sync_config`, `briefing_config`, `alert_config`, `notifications`.

- Schema lives in `backend/db.js`; created lazily on first query.
- `reviews` dedupes on `(business_id, source, external_id)`.
- `ai_analyses` is one row per review with free-form `themes`/`emotions` JSON arrays.
- `responses`, `draft_queue`, `chat_history` have **no HTTP routes**; the frontend keeps replies/drafts/chat only in memory. They are lost on refresh. This is the biggest product/data gap.
- No migrations table/versioning; no Postgres path yet.

## AI call sites

| Caller | Provider | Notes |
|---|---|---|
| `backend/routes/gemini.js` | `callGemini` (Gemini → Groq) | 6 prompts: analyze, briefing, draft, chat, custom, recommendations |
| `backend/services/briefingService.js` | `callGemini` | Cron-generated email text |
| `backend/routes/huggingface.js` | HuggingFace router | Key server-side; client-supplied `model` is not allowlisted |
| `src/services/geminiService.js` | `/api/gemini/*` | Frontend wrapper, batch size 5, neutral fallback |
| `src/services/unifiedAI.js` | `/api/huggingface/chat` | Fallback only activates after `testApiKey()`, which nothing calls — effectively dormant |

No user-supplied AI key exists (contrary to the old README). `hasApiKey()` always returns true; the legacy `getStoredApiKey`/`saveApiKey` exports are no-ops kept for tests.

AI output is parsed with `cleanJSON` (first `{` to last `}`). There is no schema validation, no verbatim-quote check, no retry policy, no prompt versioning and no caching.

## Security posture

Fixed in this pass:

- Express error middleware had 3 arguments and never ran. Fixed (4 args).
- SQLite wrapper could not bind JS booleans, so `onboardingComplete: true` always returned 500. Fixed centrally.
- Auth responses had inconsistent shapes (signup returned snake_case). Unified via `publicUser`.
- Password minimum is now 8 on signup/reset, server and client.
- JWT cookie now sets explicit `SameSite=Lax`.
- Double-submit CSRF protection on every state-changing API route (readable `csrf` cookie + `X-CSRF-Token` header).
- “Delete all data” now also clears `chat_history` and `notifications`.
- Alert config no longer wipes a stored webhook when the masked form is resubmitted.
- Schema init retries after a failed run instead of latching `initialized`.
- `react-router-dom` bumped to 7.18.5 (advisories fixed).
- Demo data: `POST/DELETE /businesses/:id/sample` seeds reviews **and** analyses (no AI key needed).
- Feedback: `POST /feedback` + Settings form, stored in `feedback`.
- Cause Engine (Phase 2): aspect taxonomy, zod-validated AI output with verbatim-evidence checks, deterministic no-key fallback, `ai_jobs` progress, cause aggregation (impact/trend/share/quotes), fix generation + status + baseline, `/home` payload, `/causes` screen.
- Sprint 1 foundations: dual-mode SQLite/Postgres pool (`DATABASE_URL` switches to Neon-ready Postgres with migrations; suite passes on both), Zod body validation on mutation routes, active-business header + switcher, account export/delete, client tier control removed.
- Quota: free businesses are capped at 150 analyzed reviews/month (usage table).

Open / deferred:

- **SQLite on free hosting**: data is lost on redeploy without a disk (masterplan P1). Blocked on a Postgres/Neon URL.
- zod request-body validation exists only on new routes (fixes) and AI output; legacy routes still use manual checks.
- `subscriptionTier` is no longer client-writable (fixed).
- Password reset has no email delivery in production (token only logged in dev).
- Login has no per-account lockout beyond the shared IP rate limit.
- `xlsx` has an unfixed upstream advisory (prototype pollution / ReDoS). This app only writes spreadsheets, never parses untrusted `.xlsx`; accepted risk, documented in `DECISIONS.md`.
- Review text is sent to AI providers without PII stripping.
- Prompt-injection guardrails are basic (untrusted reviews are delimited in the prompt, output is schema-checked; no instruction-ignore hardening yet).
- No account deletion endpoint (only business data deletion).
- Google Places returns ~5 reviews and Yelp Fusion ~3 excerpts; API sync cannot replace paste/CSV (masterplan P4).
- Multi-business switching is backend-only; all routes pick the user’s first business.
- No PostHog/Sentry yet (needs accounts/keys).
- Cause engine fallback is keyword-based English matching; AI is used when a key exists.

## Dead / stale code

Removed in this pass (grep-verified unused):

- `src/services/unifiedAI.js` duplicate service exports.
- `src/components/BusinessSwitcher.jsx`.
- `backend/middleware/validation.js`.
- `src/App.css`, `src/assets/{hero.png,react.svg,vite.svg}`, `public/icons.svg`.
- `build_error.txt`, `tmp_query.mjs`.
- Stale `platformLabel` references (API returns `source`).
- Demo docs moved to `docs/internal/`.

Still stale / duplicated:

- `src/pages/Reports.jsx` hand-builds a PDF while `src/services/exportService.js` has a second implementation.
- `src/styles/responsive.js` injects CSS at runtime.
- Legacy no-op AI-key exports.
- HuggingFace fallback is unreachable in practice.

## Tests

- Frontend: 6 files, 67 tests (Vitest + Testing Library).
- Backend: 3 files, 26 tests (`node --test`), covering auth, tenant isolation, config upserts, dedupe, boolean binding and delete-all.
- CI runs lint, build, frontend tests and all backend tests.
- No E2E tests, no AI golden fixtures, no coverage thresholds.

## Masterplan gap snapshot

| Item | Status |
|---|---|
| P1 Postgres / durable data | Code + migrations + CI done; production cutover needs the owner’s Neon `DATABASE_URL` |
| P2 Server-side AI keys | Already true; README corrected |
| P3 Reduce to 6 screens | Partial: mobile bottom nav + Causes screen; old screens still routed |
| P4 Honest ingestion | Paste + CSV + manual + sample exist; CSV limited to `.csv` |
| P5 Sample demo | Backend + Settings + Causes done; “sample without signup” missing |
| P6 Repo junk | Done |
| P7 Analytics / feedback | Feedback done; PostHog/Sentry deferred (need owner keys) |
| P8 Plain-language UI | Core surfaces rewritten (Causes/Reviews/Replies/Ask/Settings); some legacy chart copy remains |
| P9 Strict AI JSON | Done for the Cause Engine (zod + evidence check); legacy AI routes pending |
| P10 Rate limits / quotas | Analysis quota + rate limit + CSRF; reply quotas pending |
| P11 Mobile-first IA | Done for navigation: bottom tabs + More sheet; every checked screen fits 360px |

## Phase 0 exit

- [x] Codebase read end to end; this audit written.
- [x] Junk removed/moved; README rewritten.
- [x] `.env.example` complete (`LOG_LEVEL` added).
- [x] Deploy-blocking bug fixed (relative `/api` + Vite proxy).
- [x] Security advisories triaged (`react-router` patched, `xlsx` risk documented).
- [x] CSRF + feedback + sample data shipped (Phase 1 slice).
- [x] Cause Engine shipped with tests and a no-key fallback (Phase 2).
- [x] Design-system + mobile navigation pass (Phase 3 partial): tokens, shell, 360px screens, dark mode.
- [x] AI golden fixtures, usage endpoint/meter, digest preview, shared mailer (Resend/SMTP), PWA manifest (Sprints 3–5).
- [x] Lint, unit, integration and build green.

Next: supply Neon `DATABASE_URL` for production cutover; then finish Phase 3 screens (Home, Reviews, Replies, Report), reply persistence/quotas, digest/alerts retention (Phase 4), and observability (Phase 5).
