# Execution Plan — Implement Full Marketing Automation Specification

**Date:** 2026-12-16
**Branch:** `feat/marketing-automation-full-implementation`
**Base:** `main`
**Source doc:** `.ai/specs/2026-09-28-marketing-automation-module.md`
**Owner:** `pkarw`

## Goal

Implement the remaining phases (1b–6) of `.ai/specs/2026-09-28-marketing-automation-module.md` on top of the Phase 1a schema & GDPR privacy foundation inside `@piotrkarwatka/marketing-automation`, verify end-to-end installation and live execution inside an Open Mercato app, and attach browser screenshots to the PR.

## Scope

- **Phase 1 — Pure Journey Engine (`lib/engine/`) & Validators (`lib/validators.ts`):**
  - Pure, DB-free journey sequencing engine (`types.ts`, `steps.ts`, `triggers.ts`, `split.ts`, `audience.ts`, `narrowing.ts`, `policy.ts`, `executor.ts`, `canvas-tree.ts`, `analytics-math.ts`, `tokens.ts`).
  - Save-time Zod validation (`validators.ts`), cascade loop guard, A/B deterministic lane hashing & flattening, null-safe audience evaluation (`matchesAudience`), superset-only narrowing planner, quiet hours / preferred send hour / frequency cap / consent send gates, and signed purpose-pinned HMAC tokens.
- **Phase 2 — Runtime Services, Subscribers, Workers & AI Tools (`lib/`, `subscribers/`, `workers/`, `ai-tools.ts`):**
  - Subject document builder (`subject-document.ts`) with optional-module degradation (`sales`, `catalog`), consent & contact preferences (`consent.ts`, `preferences.ts`), durable run claim-and-lease lifecycle (`runs.ts`), dispatcher & real step execution + journey preview + test send (`dispatcher.ts`), analytics & A/B winner promotion + linear attribution (`analytics.ts`), saved segments, score rules (anti-self-reference + erasure guard), loyalty tiers, referrals, product price watches, inbound hooks, and propose-only AI authoring tools (`ai-tools.ts`).
  - Event subscribers (`subscribers/marketing-events.ts`), queue workers (`workers/dispatch.ts`, `workers/resume.ts`, `workers/sweep.ts`), and enabling `setup.ts` schedules.
- **Phase 3 — API Routes (`api/`):**
  - Authenticated CRUD & action routes for campaigns (list/create, get/delete, `save-graph` with optimistic locking 409, `enabled`, `test-dispatch`, `test-send`, `analytics`, `apply-winner`, `audience-estimate`), palette, runs, consents, segments, score rules, content blocks, inbound hooks, and customer marketing profile + rescore.
  - Public signed-token endpoints: open pixel (1×1 GIF), click redirect (302, http(s) check), one-click unsubscribe (GET/POST RFC 8058 HTML), NPS survey (GET/POST), and HMAC-verified inbound webhook intake.
- **Phase 4 — Backend UI Screens & Visual Journey Editor (`backend/`, `components/`):**
  - Campaigns list & create screen (`/backend/marketing`), visual journey canvas & step inspector + audience/policy/preview/analytics tabs (`/backend/marketing/campaigns/[id]`), runs & dead-letter inspector (`/backend/marketing/runs`), consent register (`/backend/marketing/consents`), segments (`/backend/marketing/segments`), score rules (`/backend/marketing/score-rules`), content blocks (`/backend/marketing/content-blocks`), and inbound hooks (`/backend/marketing/inbound-hooks`).
- **Phase 5 — Build, Unit Tests, Live Open Mercato Integration & Screenshots:**
  - Comprehensive unit tests for the pure engine, validators, tokens, split/attribution math, and `create-mercato-module` package build.
  - Live install & test inside a real Open Mercato app (`yarn generate`, `yarn db:migrate`, live Next.js server, API + Playwright UI walkthrough) with screenshots attached to the PR.

## Non-goals

- Modifying `@open-mercato/core` or any core monorepo package.
- Implementing features explicitly marked "Deliberately not built" in the spec (abandoned cart, SMS/WhatsApp/push customer channels, per-customer coupons).

## Risks

- Package must remain 100% portable under `create-mercato-module` (`build.cjs` + `dist/` + `types/` + zero `@/.mercato/generated` imports).
- Optional modules (`sales`, `catalog`, `scheduler`, `ai-assistant`) may be absent in host apps — all reads must degrade gracefully.

## Progress

PR: #1

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Pure Engine, Validators & Unit Tests

- [x] 1.1 Implement pure engine modules (`lib/engine/*`) and save-time validators (`lib/validators.ts`) — `b3735eb`
- [x] 1.2 Add comprehensive pure engine, token, split, audience, narrowing, and validator unit tests — `b3735eb`

### Phase 2: Runtime Services, Subscribers, Workers & AI Tools

- [x] 2.1 Implement subject document, consent/preferences, durable runs, and dispatcher services — `bc78d67`
- [x] 2.2 Implement analytics, segments, score rules, tiers, referrals, watches, inbound hooks, and propose-only AI tools — `bc78d67`
- [x] 2.3 Implement event subscribers, queue workers, and enable module schedules in `setup.ts` — `bc78d67`

### Phase 3: Authenticated & Public API Routes

- [x] 3.1 Implement campaign, palette, runs, and consent API routes — `0b149a5`
- [x] 3.2 Implement segments, score rules, content blocks, inbound hooks, profile, and public tracking/unsubscribe/NPS routes — `0b149a5`

### Phase 4: Backend UI Screens & Visual Journey Canvas

- [x] 4.1 Implement campaigns list, visual journey canvas editor, journey preview, and analytics views — `34a6858`, `a0504e3`
- [x] 4.2 Implement runs, consents, segments, score rules, content blocks, and inbound hooks screens — `34a6858`

### Phase 5: Build, Live Open Mercato Verification & Screenshots

- [x] 5.1 Rebuild `dist/` & `types/`, verify `npm run build` and `npm test`, and test live inside Open Mercato with Playwright screenshots — `a0504e3`
- [x] 5.2 Complete code review pass, attach screenshots to PR, and finalize — `a0504e3`

### Phase 6: Full-Spec Upgrade (Zero Stubs), Live 16-Screen Verification & Showcase README

- [x] 6.1 Port complete 100% full-spec implementation (24 entities, 7 migrations, 53 API routes, 16 backend screens, customer portal preference centre, dashboard widget, `@xyflow/react` + `@dagrejs/dagre` journey canvas, deliverability breaker, RFM, price watches, referrals, lead routing, AI authoring + copy drafting, 5 locales) merged with GDPR privacy handler (`marketing_inbound_requests` included)
- [x] 6.2 Add zero-dep `tests/engine.test.cjs` + 24-entity `tests/build.test.cjs`, verify `npm run build`, `npm test`, `npm pack --dry-run`, and live Open Mercato `0.11.1` E2E across all 16 screens with 0 API/page errors
- [x] 6.3 Upload 14 polished screenshots to `qa-evidence-pr-1/pr-1-full/` and craft showcase `README.md` with badges, live UI gallery, Mermaid architecture diagram, and Open Mercato Modules Marketplace metadata
