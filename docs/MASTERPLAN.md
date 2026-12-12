# ReviewIQ v2 — masterplan (operational summary)

Condensed for agents. The owner’s full document is the source of truth; this file keeps the working rules, scope, schemas and gates that code must satisfy.

**Status:** Phase 0 done · Phase 1 partial (Postgres blocked on `DATABASE_URL`) · Phase 2 done · Phase 3 partial (design system, shell, mobile nav, Causes/Reviews/Ask copy) · Phases 4–5 pending.

## North Star

Help a non-technical owner of a small hotel or shop understand **why** customers are unhappy and **what to fix first**, from their own reviews, in under 10 minutes on a phone.

Home screen must answer in 30 seconds:

1. What are customers complaining about this month, and is it getting better or worse?
2. What are the top 3 things to fix this week, with real quotes?
3. Which reviews need a reply today, with a drafted reply?

Positioning: “Not another dashboard. A weekly to-do list built from your reviews.” Cause-first, not score-first.

## Agent rules

- Mobile-first: every screen works at 360px before desktop.
- Plain language in the UI: no “sentiment score”, “RAG”, “tenant”, “Oracle”.
- Never ask the user for an AI API key; keys are server-side only.
- AI output is JSON validated with zod: retry once, then fall back gracefully. Never a blank screen.
- Every list/chart has loading, empty (with next action) and error (with retry) states.
- No new dependency without a one-line justification in `DECISIONS.md`.
- Small commits: one task = one commit. Tests for every new backend route and AI parser.
- Never log review text, emails, tokens or API keys.
- Verify against the North Star before adding scope.

## Target users

Primary: small hotels/guesthouses/homestays (5–60 rooms) and small shops/restaurants/cafés (1–5 locations); owner or manager, non-technical, phone-first, reads Google/Booking/MakeMyTrip/TripAdvisor/Zomato reviews.

Personas: Ramesh (52, 18-room hotel, hates complex software) and Priya (34, two boutiques, wants the one thing to fix).

## Scope decisions

KEEP: auth, CSV/paste import, AI analysis (rebuilt aspect-based), reply generator, weekly email, alerts (email primary, Slack optional), one-page PDF, multi-business simplified.

MERGE: Dashboard + Trends + themes + emotions → Home (“This Week”) + Causes. Action Plan + templates → Causes → Fix list. Auto-Responder + Compose → Replies. Oracle chat → floating Ask sheet with citations.

CUT/hide: command palette, emotion cloud, chart sprawl (max 3 charts), browser-side AI fallback, custom-template UI (presets only).

ADD: Cause Engine, fix tracking (“Did it work?”), 3-step onboarding with sample data, email-forward ingestion (later), feedback + analytics, industry presets (Hotel/Shop), export/delete my data.

## Hero journey

Landing → “Try sample hotel” (no signup) or signup → onboarding (business type; paste/CSV/sample; progress) → Home with headline, top 3 causes, needs-reply count → cause detail (quotes, fixes, mark fixed) → Replies (copy/share) → “Get this every Monday by email?”.

Activation: first cause card within 10 minutes of signup. Retention: opens Home or the digest in week 2.

## Ingestion priority (be honest)

1. Paste text (AI splits unstructured text into reviews).
2. CSV via PapaParse with preview + column mapping.
3. Sample data (80 hotel / 60 shop reviews, `is_sample=true`, one-click delete).
4. Manual single review.
5. Google Business Profile OAuth (after pilots ask).
6. Yelp/Places APIs — label “latest few reviews only” (Places ≈5, Yelp ≈3 excerpts).
7. Email-forward ingestion (later).

Dedupe: `hash = sha1(business_id + source + normalized_text + date_day + author)`, unique on `(business_id, hash)`. Never scrape sites.

## AI engine

Pipeline: normalize → per-review analysis (batch 10–20) → store aspects → aggregate causes in code → rank → generate cached fixes → weekly digest narrative.

Aspect taxonomies:

```json
{
  "hotel": ["cleanliness","room_condition","bathroom","bed_comfort","noise","ac_heating","wifi","staff_behavior","check_in_out","breakfast_food","location","value_for_money","safety","parking","water_hot_water","amenities_pool_gym","booking_mismatch"],
  "shop": ["product_quality","product_availability","pricing_value","staff_behavior","billing_wait_time","store_cleanliness_ambience","returns_refunds","delivery","sizing_fit","packaging","parking_access","online_vs_instore_mismatch"],
  "cafe_restaurant": ["food_taste","portion_value","service_speed","staff_behavior","cleanliness","ambience_noise","pricing","order_accuracy","wait_time","hygiene","delivery_packaging"]
}
```

Always allow `other` with a short label.

Per-review schema (zod):

```json
{
  "review_id": "string",
  "overall": "happy | mixed | unhappy",
  "score": 0,
  "language": "en",
  "aspects": [{ "aspect": "cleanliness", "mood": "positive|negative|neutral", "severity": 1, "evidence": "verbatim quote ≤140 chars", "owner_can_fix": true }],
  "urgent": false,
  "urgent_reason": null,
  "needs_reply": true
}
```

Rules: severity 1 minor, 2 real problem, 3 safety/hygiene/legal/repurchase loss. `urgent` only for safety, hygiene, harassment/discrimination, theft, legal threats. Evidence must be a verbatim substring; drop aspects that fail. Support English/Hindi/Marathi/Hinglish; keep evidence in the original language.

Cause math (code, not AI), window `W` default 30 days vs previous window:

```
weighted(aspect) = Σ severity_weight × exp(-age_days / 30)   # 1→1, 2→2.5, 3→5
impact = weighted normalized 0–100 across aspects
trend = (mentions_W - mentions_prev) / max(mentions_prev, 1)
share = negative reviews mentioning aspect / total negative reviews
```

Cause card: `{aspect, plain_title, impact, mentions, share, trend, top_quotes[3], first_seen, last_seen}`.

Fixes: 3 per top cause, cached by `cause_hash`; each has title ≤8 words, what to do, effort/cost/impact, and how to check it worked. Reject generic advice.

Replies: 2 variants, review’s language, acknowledge the specific complaint, no excuses, no refund promises unless enabled, offline contact for negatives, ≤90 words, never mention AI.

Digest: AI writes only the headline/narrative; all numbers come from code. Subject: `Your week at {business}: {n} new reviews, {top_cause}`.

Reliability: 25s timeout + 1 retry, Gemini → Groq → optional HF, cache by `sha1(prompt_version + review_text)`, `prompt_version` column, monthly quotas (Free: 150 analyses, 20 replies), `ai_jobs` queue with `queued|running|done|failed`, progress polling/SSE, strip PII when feasible, never block UI on AI.

Ask: keyword/aspect retrieval is enough for MVP; answers cite `[#review_id]`; refuse when evidence is thin.

## Data model (target: Postgres)

`users`, `businesses`, `memberships`, `sources`, `reviews`, `review_analyses`, `review_aspects`, `causes_cache` (optional), `fixes`, `replies`, `digests`, `alerts`, `alert_settings`, `ai_jobs`, `usage`, `feedback`, `events`.

Indexes: `reviews(business_id, reviewed_at desc)`, `review_aspects(review_id)`, `review_aspects(aspect)`, `fixes(business_id, status)`.

Migration: keep the existing `db.js` pool-wrapper interface, swap the driver to `pg`, numbered SQL migrations in `backend/migrations/`, run on startup, provide a SQLite→Postgres export script.

## API surface (target)

Auth as today. Then, under `/api`:

```
POST/GET /businesses, PATCH /businesses/:id
POST/DELETE /businesses/:id/sample
POST /businesses/:id/reviews/{paste,csv,manual}
GET /businesses/:id/reviews?filter=needs_reply|urgent|negative&q=&page=
POST /businesses/:id/analyze → {job_id}; GET /jobs/:id
GET /businesses/:id/home | causes | causes/:aspect
POST /businesses/:id/fixes/:id/status; GET /businesses/:id/fixes/:id/impact
POST /reviews/:id/replies; PATCH /replies/:id
POST /businesses/:id/ask
GET/PUT /businesses/:id/digest-settings; POST /businesses/:id/digest/preview
GET /businesses/:id/export.csv|pdf
POST /feedback; DELETE /account
```

All inputs via zod; every business route checks membership; AI routes have per-user limits.

## UI/UX

Navigation (6 destinations): Home, Causes, Reviews, Replies, More (+ floating Ask). Mobile bottom tabs; desktop sidebar with business switcher.

Glossary: Sentiment→Mood; Themes→Causes; Action plan→Fix list; Auto-responder→Replies; Oracle/RAG→Ask; Executive briefing→Weekly report; Tenant→Business/team.

Screens: Landing (sample CTA), Onboarding (3 steps), Home (“This Week”: headline card, rating pulse, top 3 causes, needs-reply count, urgent banner, positive highlight), Causes list/detail (quotes, trend, fixes, “Did it work?”), Reviews (search/filter, review cards, add FAB), Replies (To reply/Drafted/Done, variants, copy), Weekly Report (preview/send/PDF), Settings (business/voice/sources/alerts/team/plan/export/delete), Ask sheet.

Design tokens: warm paper palette (`--bg #FAF7F2`, terracotta `--primary #B4472A`, mood colors), Fraunces headings + DM Sans body, 4pt spacing, 12/20px radii, 44px tap targets, dark mode via tokens, reduced motion respected.

Copy rules: one question per screen; numbers always paired with a sentence; every insight has an action; error copy “Something went wrong on our side. Try again — your reviews are safe.”

## Phases and gates

0. Audit + cleanup + deploy-safety fixes. Gate: clean repo, green tests, audit doc. **Done.**
1. Foundations: Postgres, server-side keys (already true), quotas, zod/CSRF, Sentry/PostHog/feedback, sample data. Gate: redeploy keeps data; sample works with no key.
2. Cause Engine: taxonomies, batched zod analysis, verbatim evidence, cache/version, job queue, cause math + tests, fixes. Gate: 80 sample hotel reviews in <90s with ranked causes and real quotes.
3. UI rebuild: tokens, components, 8 screens, glossary, i18n file, states, Ask sheet, PWA, accessibility. Gate: stranger reaches first cause in ≤10 min on a phone.
4. Retention: weekly digest (Resend/Brevo, preview, unsubscribe), urgent alerts, fix impact card, PDF, team invite. Gate: pilot gets a correct Monday email unattended.
5. Pilots: onboard 10 businesses, weekly feedback loop, testimonials, pricing test.

## Launch checklist

Redeploy keeps data · signup→sample→causes · real paste analysis with real quotes · reply copy correct and AI-free · digest renders in Gmail mobile · delete-my-data verified · 360px no horizontal scroll · dark mode · Sentry/PostHog receiving · `/health` 200 · privacy/terms · feedback button works.

## Success metrics (60 days)

10 businesses onboarded, ≥5 active in week 3, median signup→first cause ≤10 min, ≥50% of activated users copy a reply or start a fix, ≥3 say “I’d pay”, one before/after testimonial.
