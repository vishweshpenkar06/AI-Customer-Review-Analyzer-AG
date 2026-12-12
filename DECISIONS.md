# Decisions log

One line per deviation from `docs/MASTERPLAN.md`, with the reason.

## Phase 0 — 2026-11-17

- **Scope:** executed Phase 0 only; Phases 1–5 are gated on the Postgres/Neon URL and, later, sample-data review. The masterplan requires one phase at a time.
- **Tooling kept:** `opencode.json`, `.codex/`, `.reticle.json` and `.reticle/` stay at the root. They are live agent tooling, not product junk; moving them breaks local workflows. Historical docs moved to `docs/internal/`.
- **AI keys:** were already server-side. The old README told users to paste a Gemini key; README corrected instead of changing code.
- **Excel export:** kept. `xlsx` has an unfixed advisory, but this app only writes spreadsheets and never parses untrusted `.xlsx`; the risk is accepted. Upgrade path: drop Excel export or replace the library when a maintained fork exists.
- **`react-router-dom`:** upgraded 7.13.2 → 7.18.5 to close the published advisories. Major 8 was avoided to keep the diff small.
- **API base URL:** changed from hardcoded `http://localhost:3001/api` to relative `/api`; Vite dev proxy forwards to the API. This was a production bug — the Docker image would have called the visitor's localhost.
- **Auth cookies:** explicit `SameSite=Lax` in addition to httpOnly/secure.
- **“Delete all data”:** now clears `chat_history` and `notifications` too. Before, private chat text survived a delete.
- **No zod yet:** the masterplan requires zod validation in Phase 1/2. Phase 0 leaves manual validation in place to keep the diff reviewable.
- **No remote repo metadata:** GitHub description/topics were not changed from this machine; do them in the GitHub UI or with `gh repo edit`.
- **Sample data, Postgres, Cause Engine, UI rebuild, digest, analytics:** not started; they are Phases 1–4 and need explicit go-ahead.
- **No git commit:** code changes are uncommitted for the owner's review.

## Phase 1 slice — 2026-11-17

- **Postgres not started:** blocked on a Neon/Postgres `DATABASE_URL`. Everything else in Phase 1 that does not need it was done.
- **Sample data size:** 60 hotel + 45 shop reviews instead of the plan’s “60–80 each”. Enough to surface causes and keep the diff readable; expand when the Cause Engine needs more fixtures.
- **Sample analyses:** demo rows seed `ai_analyses` too, so a new business sees a populated dashboard with no AI key. These are deterministic rating-based values, not AI output.
- **Sample IDs:** `source='sample'`, `external_id='sample-<n>'`, `is_sample=1`; loading is idempotent and removal only deletes `is_sample` rows.
- **CSRF:** double-submit cookie + `X-CSRF-Token` header. Auth bootstrap routes are exempt; `PUT /auth/me` is protected. Tests send the header.
- **Feedback:** stored in a new `feedback` table via `POST /feedback`; Settings has the form. No analytics vendor yet — PostHog/Sentry need accounts/keys.
- **zod validation:** deferred to the next slice. The masterplan requires it; adding it across every route plus tests is a separate, reviewable change.
- **“Try sample without signup”:** not built. The current sample path requires an account; anonymous demo needs a separate ephemeral-data design.
- **Excel export:** unchanged; still using `xlsx` (write-only usage, risk accepted above).

## Phase 2 — Cause Engine — 2026-11-17

- **New dependency:** `zod` (v4) for AI output and fix-status validation. Justified by the masterplan’s “validate every AI output” rule.
- **No Postgres:** the job queue is an `ai_jobs` row updated by an in-process fire-and-forget worker. This is single-instance only; the upgrade path is a real worker with `FOR UPDATE SKIP LOCKED` when Postgres lands.
- **Analysis fallback:** when no AI key is configured or the provider fails, a keyword-based heuristic produces aspects with verbatim evidence. Ceiling: English keyword matching; upgrade by improving the taxonomy/keyword map or requiring AI.
- **Evidence rule:** any AI aspect whose quote is not a verbatim substring of the review is dropped. Quotes shown in the UI are always real.
- **Sample data now seeds** `review_analyses` and `review_aspects` too, so `/causes` and `/home` work with zero AI calls. Sample dates are denser near today so the 30-day window has evidence.
- **Quota:** free tier hard-coded at 150 analyzed reviews/month, enforced at enqueue and recorded in `usage`. Plan-aware quotas come with billing.
- **Limits:** max 100 reviews per job, batches of 10, 25s AI timeout, one retry inside the prompt call path.
- **Frontend scope:** added a plain-language `/causes` screen only. The old Dashboard/Trends/Oracle screens remain until Phase 3; `/home` returns the v2 payload but the new Home screen is not built yet.
- **Fix generation:** AI when available, otherwise aspect-specific templates plus two operational fixes. “Did it work?” returns `not_enough_time` until 14 days after `done`.
- **Tests:** unit tests for aggregation/heuristics, HTTP flow for sample → causes → fixes → analyze → progress.


## Phase 3 slice — UI polish — 2026-11-17

- **Brand palette:** kept teal as the primary brand and added terracotta as the warm accent, instead of switching the whole product to terracotta. The existing success/mood colours (green/amber/red) are semantically separate; a full hue swap would have made “positive” read as brand red until every inline colour was migrated.
- **Design system:** rewrote `src/index.css` with layered surfaces, editorial type scale, 44px tap targets, focus rings, dark mode, and shared primitives (hero panel, stat tile, quote block, auth shell). No UI library added.
- **Navigation:** desktop sidebar simplified to Dashboard / Causes / Reviews / Replies + a “More” group; mobile now uses a fixed bottom tab bar with a More sheet (Ask, Compose, Analysis, Trends, Import, Reports, Settings, Log out). The old hamburger drawer was removed.
- **Glossary applied to core surfaces:** Happy/Mixed/Unhappy, Causes, Replies, Ask, Fix list. Some legacy screens still use chart-heavy copy until their rebuild.
- **Dead affordances removed:** “Continue with Google” buttons (no backend flow existed).
- **Responsive:** verified at 360×800 and 1440×960 in light and dark; no horizontal overflow on Landing, Dashboard, Causes, Reviews, Settings, Upload.
- **Developer HUD:** Reticle’s floating dock is dev-only and appears in development screenshots; it is not part of the app.
- **Not done:** full Home/Reviews/Replies/Report screen rebuilds, i18n files, PWA, analytics.

## Sprint 1 — foundations — 2026-11-17

- **Postgres:** added a dual-mode pool. SQLite stays the zero-config default for local dev/tests; setting `DATABASE_URL` (Neon in production) switches to `pg` with numbered migrations in `backend/migrations/`. The three raw better-sqlite3 call sites were rewritten to portable `pool.query` so both dialects share one path. Verified: full backend suite (43 tests) passes on SQLite **and** on a real Postgres 16 container. Production cutover still needs the owner’s Neon connection string (secret, never committed).
- **Validation:** Zod schemas for every mutation body plus a merge-over validate middleware; legacy routes keep their internal guards as defence in depth.
- **Active business:** clients may send `X-Business-Id`; the server verifies membership and falls back to the first business. Settings gained a business switcher (shown when the user has more than one).
- **Subscription tier:** no longer client-writable. The demo “Upgrade” button now registers interest via feedback copy instead of self-granting Pro.
- **Account safety:** `GET /auth/export` (no password hash) and `DELETE /auth/account` (password-confirmed, FK cascades) added with tests.
- **CI:** added a dedicated Postgres job running the backend suite against a service container.
- **Email/analytics/errors:** still env-gated and deferred to Sprints 4–5; no paid service was introduced.

## Sprint 2 — product screens — 2026-11-17

- **Home (`/home`)** added from the Cause Engine payload; Dashboard remains accessible during transition. Login/onboarding/upload now land on Home.
- **Persistent replies:** server-side drafts with two variants (AI when keyed, calm templates otherwise), monthly quota of 20, saved list + status flow. The in-memory AutoResponder queue remains as a legacy surface.
- **Reviews:** mood filter added (Happy/Mixed/Unhappy) alongside cause search.
- **Ingestion:** sample CTA added to Upload; Settings remains the load/remove path.
- **Navigation:** sidebar + bottom tabs now lead with Home/Causes/Reviews/Replies; Dashboard moved to “More”.

## Sprints 3–5 — reliability, retention, polish — 2026-11-17

- **AI eval:** golden heuristic fixtures (9 cases) lock expected aspects/evidence/overall; the deterministic analyzer is the no-key fallback, with Gemini/Groq when configured.
- **Usage:** `GET /businesses/:id/usage` exposes monthly analysis/reply consumption; Settings shows an AI usage meter. Reply drafts are capped at 20/month on free.
- **Ask:** chat context now carries review IDs and requires `[#id]` citations; frontend passes IDs through.
- **Email:** single `mailer.js` — Resend (free tier) via fetch when `RESEND_API_KEY` is set, otherwise SMTP, otherwise log-only. Briefing and alert services now share it.
- **Digest:** `POST /businesses/:id/digest/preview` builds subject + HTML from coded numbers (subject renders the business name; quotes are HTML-escaped). Settings Briefings can open the preview. One-page PDF already existed in Reports.
- **PWA:** manifest + theme/apple meta added (SVG icon only; a 192/512 PNG set is a follow-up).
- **Analytics/errors:** PostHog/Sentry intentionally not added — they need owner accounts/keys and DSN/project secrets not available in this environment; structured logs remain the baseline.
- **Repo hygiene:** removed committed Playwright screenshots and gitignored `.playwright/`.
- **Verification:** backend suite passes on SQLite and Postgres (54 tests); frontend tests and production build pass; Home/Replies visually checked at 360px and 1440px.
