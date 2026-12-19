<div align="center">

# Marketing Automation for Open Mercato

**v0.8.0 — Zero-Party Data Quizzes, Loyalty & Referral 2.0, AI Growth Strategist & Fatigue Cap 2.0**

**Capture zero-party preferences with live Catalog + WMS product quizzes, run native VIP Loyalty & Referral 2.0 inside your Customer Portal, turn ERP and warehouse anomalies into 100% Human-in-the-Loop AI Growth Briefings, and enforce cross-channel Fatigue Cap 2.0 governance — all natively inside Open Mercato `v0.12+` with full `56/56` table privacy, data-exit, and AES-GCM tenant encryption compliance.**

[![CI](https://github.com/pkarw/marketing-automation/actions/workflows/ci.yml/badge.svg)](https://github.com/pkarw/marketing-automation/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Open Mercato](https://img.shields.io/badge/Open%20Mercato-%3E%3D0.12.0%20(v0.12%2B%20only)-0f172a.svg)](#requirements-and-scope)
[![Locales](https://img.shields.io/badge/locales-en%20%7C%20pl%20%7C%20de%20%7C%20es%20%7C%20ko-6366f1.svg)](#for-developers)

[Live Landing Page](https://pkarw.github.io/marketing-automation/) · [Product Demo](#product-demo) · [Why Open Mercato Marketing Automation?](#why-open-mercato-marketing-automation-vs-klaviyo-hubspot-customerio-brevo--mautic) · [What's new in v0.8.0](#whats-new-in-v080) · [Screenshots](#screenshots) · [Requirements](#requirements-and-scope) · [Install](#installation) · [First campaign in 10 minutes](#your-first-campaign-in-10-minutes) · [Templates](#built-in-templates) · [Consent, GDPR & Deliverability](#consent-gdpr-and-deliverability) · [Troubleshooting](#troubleshooting) · [For developers](#for-developers)

</div>

## Product Demo

<div align="center">

<a href="./docs/videos/marketing-automation-v0.8.0-demo.mp4"><img src="./docs/videos/v0.8.0-thumbnail.png" alt="Marketing Automation v0.8.0 — Zero-Party Data Quizzes with Catalog & WMS Stock Picker, Loyalty & Referral 2.0 in Customer Portal, AI Growth Briefings (100% HITL), Fatigue Cap 2.0 Governance, and AES-GCM Encryption. Click to watch the demo." width="100%" /></a>

**[▶ Watch the v0.8.0 product demo](./docs/videos/marketing-automation-v0.8.0-demo.mp4)** (MP4, 51.9 seconds, 2.9 MB)

Prefer a quick look? [Watch the 14.0s silent overview loop](./docs/videos/marketing-automation-v0.8.0-hero-loop.mp4) (MP4, 833 KB) · [Live landing page](https://pkarw.github.io/marketing-automation/) ([source](./docs/landing/index.html))

</div>

---

## Why Open Mercato Marketing Automation vs Klaviyo, HubSpot, Customer.io, Brevo & Mautic

External marketing clouds sit outside your ERP, warehouse, CRM, loyalty ledger and customer portal — forcing you to stitch together brittle contact syncs, bolt on separate quiz and loyalty SaaS subscriptions, trust self-attributed gross revenue claims, and pay steep per-contact SaaS tiers as your audience grows. **Open Mercato Marketing Automation runs natively inside your Open Mercato `v0.12+` instance**, directly on your live **CRM, Sales, Catalog, WMS and Customer Portal** data.

**What sets `v0.8.0` apart:**

- **Zero-ETL ERP, CRM, Catalog, WMS & Customer Portal symbiosis** — read live orders, deals, SKUs, warehouse stock, promotions and customer portal profiles directly. No Zapier bridges, no duplicate contact databases, and no out-of-stock quiz or email recommendations.
- **Zero per-contact SaaS tax** — MIT-licensed and self-hosted inside Open Mercato. Scale from 10,000 to 500,000+ contacts without paying $1,500–$5,000+/month for contact tiers, loyalty add-ons, or multi-brand workspaces.
- **Zero-Party Quizzes + Native Loyalty & Referral 2.0** — replace standalone quiz popups and loyalty apps with a native 4-step Quiz Editor (live Catalog + WMS stock picker) and a brand-aware Loyalty & VIP Tiers program embedded directly in the Customer Portal.
- **True Net Paid Revenue + Deterministic Holdout Lift** — measure B2C paid orders (net of refunds, multi-currency FX) and B2B won deals, prove incremental lift with deterministic Global Holdout Groups (Welch's t-test & two-proportion z-test), and run ERP Retention Cohorts, Predictive LTV/Churn, and Apple MPP-filtered 7×24 STO.
- **Autonomous AI Growth Strategist (100% HITL) + 60 MCP Tools** — detect RFM at-risk waves, WMS overstock, revenue anomalies and deliverability drops, and generate draft-only campaign plans alongside 60 MCP tools and 7 rich AI Copilot cards — a human always reviews the diff and approves before anything publishes.
- **Fatigue Cap 2.0 + Enterprise Governance + Full `56/56` Privacy & AES-GCM Encryption** — enforce a shared Email + SMS + Portal message budget with quiet hours and transactional exemptions, gate launches with maker-checker Approval Workflows and 16 Pre-Flight Guardrails, and ship with `56/56` tables covered by `privacy.ts`, `data-exit.ts`, and AES-GCM tenant encryption (`TENANT_DATA_ENCRYPTION=true`).

| Capability | Open Mercato Marketing Automation (`v0.8.0`) | Klaviyo | HubSpot | Customer.io | Brevo | Mautic |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **ERP / CRM / Catalog / WMS integration** | **Native Zero-ETL** (CRM, Sales, Catalog, WMS, Promotions, Portal) | Sync / connectors | Native CRM; ERP via sync | Event/API sync | Sync / plugins | Plugins / sync |
| **Pricing model at scale** | **MIT open-source, $0 per-contact tax** | Steep per-active-profile tiers | High per-marketing-contact tiers | Per-profile & volume tiers | Volume + add-on tiers | Open-source (self-hosted) |
| **Zero-party quizzes with live WMS stock** | **Native** (4-step Quiz Editor + live Catalog & WMS stock picker, hosted & embed) | Add-on / third-party | Third-party | Third-party | Third-party | Forms only |
| **Loyalty, VIP Tiers & Referral 2.0** | **Native** (earn rules, return clawback, VIP tiers, 1:1 coupon rewards, Customer Portal card) | Separate paid add-on | Third-party | Third-party | Basic loyalty add-on | None |
| **Revenue attribution & holdout lift** | **True Net Paid (B2C + B2B) + Global Holdout Lift** (Welch t-test, z-test) | Self-attributed gross; holdout on upper plans | Attribution on Enterprise | Basic conversion goals | Basic campaign revenue | Basic |
| **Predictive cohorts & STO** | **ERP Retention Cohorts, LTV/Churn, Apple MPP-filtered 7×24 STO** | Predictive & STO (paid tiers) | Enterprise tiers | Limited | Paid add-on | None |
| **Cross-channel Fatigue Cap 2.0** | **Shared Email + SMS + Portal budget** (24h/7d/30d, quiet hours, deferral, audit log) | Smart Sending (basic window) | Basic frequency cap | Basic frequency cap | Basic | Basic |
| **AI Copilot & Autonomous Strategist** | **AI Growth Briefings (100% HITL) + 60 MCP tools + 7 Copilot cards** | Proprietary AI (closed) | Breeze AI (closed) | Basic AI | Basic AI | None |
| **CRM & Service Guards** | **Active-Deal Guard, Sales-Reply Auto-Pause & Service Guard** (open claims/returns) | None natively | Workflows (manual setup) | Manual | Manual | Manual |
| **Privacy, GDPR & Tenant Encryption** | **`56/56` tables in `privacy.ts` + `data-exit.ts` + AES-GCM `encryptionMaps`** | SaaS-hosted | SaaS-hosted | SaaS-hosted | SaaS-hosted | Self-hosted (manual PII enc.) |

---

## What's new in v0.8.0

### 1. Zero-Party Data Quizzes & Interactive Capture
- **4-step Quiz Editor** under **Acquisition and programs → Quizzes** (`Questions → CRM mapping → Results and SKUs → Display`): build single- or multi-choice preference quizzes, map answers directly to CRM custom fields, and configure hosted or embedded display rules.
- **Live Catalog + WMS stock picker:** pick product recommendations straight from your Open Mercato **Catalog** with a live warehouse check (`resolveAvailabilityBatch`) that automatically hides out-of-stock SKUs so customers never get recommended unavailable items.
- **Privacy-first capture:** hosted (`/[orgSlug]/quiz/[slug]`) and embeddable (`/embed/[slug]`) quiz pages support optional **Double Opt-In before writing CRM fields** and an **"Allow skipping email and still show results"** mode where anonymous sessions never create empty CRM contacts.

### 2. Loyalty & Referral 2.0
- **Brand-aware Loyalty Engine** under **Acquisition and programs → Loyalty and referrals** with dedicated tabs for **Points and rewards**, **VIP tiers**, and **Referrals 2.0**.
- **Order-native earn rules & return clawback:** award points for paid orders (with configurable pending days and automatic return clawback), account creation, and quiz completion.
- **VIP Tiers & 1:1 Coupon Rewards:** configure tiers (e.g. Bronze, Silver, Gold) with point multipliers, downgrade grace periods (default 30 days), protection for manually assigned VIP tiers, and reward redemption that issues native 1:1 Open Mercato promotion coupons.
- **Customer Portal integration & Referral 2.0:** native **Loyalty** dashboard card (`portal:dashboard:sections`) showing live point balance, tier progress, stacked one-click **Redeem code** rewards, and personal referral code (with self-referral and partial-return protection), plus full loyalty history in **Profile** (`portal:profile:after`).

### 3. Autonomous AI Growth Strategist (100% HITL)
- **Overview → AI Growth Briefings:** scans live ERP, WMS, RFM and deliverability telemetry (guarded by a transparent 14-day baseline collector before anomaly alerts fire, plus on-demand **Scan now**) to surface **RFM at-risk waves**, **slow-moving warehouse overstock**, **revenue anomalies**, and **deliverability drops** with concrete evidence counts and estimated revenue impact.
- **100% Human-in-the-Loop draft workflow:** every briefing offers **Save as draft**, **Review draft**, **Snooze 14 days**, or **Dismiss**, backed by the new `GrowthPlanCard` in AI Copilot and **13 new MCP tools** in `strategist-pack.ts` (bringing the module to **60 MCP tools** and **7 AI Copilot cards**). AI never publishes or sends without explicit human approval.

### 4. Fatigue Cap 2.0 Cross-Channel Governance
- **Settings → Frequency Governance 2.0:** enforce a **shared Email, SMS, and Customer Portal message budget** (global per tenant or scoped per Sales Channel) with rolling **24-hour**, **7-day**, and **30-day** limits plus per-channel 7-day caps.
- **Smart deferral & exemptions:** respect customer quiet hours, choose overflow behavior (**Move to the next free slot** up to a configurable deferral window or skip, with optional high-priority overflow), guarantee that **transactional and Double Opt-In messages never consume the budget**, and audit every decision (`sent`, `deferred`, `skipped`, `bypassed`) in the live decision log.

### 5. Full Open Mercato `v0.12.0+` Privacy, Data-Exit & AES-GCM Tenant Encryption Compliance
- **`56/56` table coverage:** every single one of the module's 56 MikroORM tables is declared and verified by automated tests across `privacy.ts`, `data-exit.ts` (GDPR export/erasure with deny-listed hashes, tokens, and secrets), and `encryption.ts` (**12 PII / free-text entities** encrypted via AES-GCM envelope encryption + keyed blind-index hashes, plus **44 explicitly documented non-PII tables**).
- **Verified with `TENANT_DATA_ENCRYPTION=true`:** includes encryption backfill migrations (`Migration20261220120000_marketing_encryption_backfill` and `Migration20261221130000_marketing_v080_encryption_backfill`) and CI checks (`npm run test:encryption`, `npm run check:privacy`, `npm run check:encryption-backfill`).

<details>
<summary><strong>Everything included from v0.3.0 – v0.7.0</strong></summary>

- **Enterprise Measurement & Multi-Brand (`v0.7.0`):** deterministic Global Holdout Groups (5%–20%, Welch's t-test & two-proportion z-test), ERP Retention Cohorts (30d/60d/90d/180d), Predictive LTV / Churn & Apple MPP-filtered 7×24 STO heatmap, maker-checker Approval Workflows with 16 Pre-Flight Guardrails (9 blockers + 7 warnings), and Multi-Store / Multi-Brand workspace isolation with per-brand Customer Portal consents.
- **Full-Lifecycle Commerce, 1:1 Coupons & Service Guard (`v0.6.0`):** native 1:1 Promotion Codes with Coupon ROI attribution, Abandoned Cart / Failed Checkout / B2B Cart Approval recovery, Email Studio 2.0 (`coupon_code`, `cart_summary` with live WMS Guardrails, conditional visibility, Media Library Picker), Customer Portal banners & 30-day Snooze, Service Guard (auto-pause on open warranty/return claims), and Internal Staff Push (`notify_staff_push`).
- **Revenue Attribution, Commerce Intelligence & AI Copilot (`v0.5.0`):** Zero-ETL True Net Paid Revenue Attribution (B2C paid orders net of refunds + B2B won deals, FX, A/B winner by revenue), Back-in-Stock & Price-Drop 2.0, Live WMS Send-Time Stock Guardrails, RFM & Replenishment/Cross-Sell, ABM Buying-Group & Sales-Reply Auto-Pause.
- **Growth, Deep CRM & Omnichannel (`v0.4.0`):** CRM Marketing tab on Person/Company/Deal, Active-Deal Smart Guard, CRM journey steps, split-view Forms Studio + hosted `/[orgSlug]/lp/[slug]` + Double Opt-In, Static Lists & 4-step CSV import (hard opt-out protection), Deliverability Health (Resend/Postmark/SES webhooks), `HTTP / Webhook` step with SSRF guard, and `SMS` step with GSM-7/UCS-2 counter.
- **Marketer-Ready Studio (`v0.3.0`):** Visual Email Block Builder (`EmailDocumentV1`, Brand Kit, `localeOverrides`), 4-step Broadcasts Studio (A/B subject, timezone scheduling, Auto-UTM), Journey Canvas 2.0 (`if_else`, `wait_for_event` with timeout, Exit Criteria, Re-entry, Undo/Redo), and `marketing_email_index` keyed HMAC lookup.

</details>

---

## Screenshots

### 1. Zero-Party Quiz Builder — Questions & Privacy Controls
Build multi-step preference quizzes with Double Opt-In before CRM writes and optional anonymous results that never pollute your CRM with empty contacts.

![Quiz Builder — Questions and Privacy Controls](./docs/screenshots/v0.8.0/02-quiz-builder-questions.png)

### 2. Quiz Results & Live Catalog + WMS Stock Picker
Map quiz answers directly to Open Mercato Catalog SKUs while automatically hiding out-of-stock items via a live warehouse check.

![Quiz Builder — Catalog and Live WMS Stock Picker](./docs/screenshots/v0.8.0/03-quiz-builder-catalog-picker.png)

### 3. Hosted & Embeddable Public Quiz
Publish quizzes on a hosted URL (`/[orgSlug]/quiz/[slug]`) or embed them (`/embed/[slug]`) with explicit email consent and skip-to-results support.

![Hosted and Embeddable Public Quiz](./docs/screenshots/v0.8.0/04-public-quiz-embed.png)

### 4. Loyalty & Referral 2.0 — VIP Tiers Configuration
Configure brand-scoped loyalty programs, Bronze/Silver/Gold point multipliers, downgrade grace periods, and manual VIP tier protection.

![Loyalty Program — VIP Tiers Configuration](./docs/screenshots/v0.8.0/05-loyalty-program-tiers.png)

### 5. Customer Portal — Native Loyalty, Rewards & Referral Card
Customers see live points, VIP tier progress, stacked 1:1 coupon rewards with one-click redemption, and their personal referral code directly on the Portal Dashboard.

![Customer Portal — Loyalty Points, Rewards and Referral Card](./docs/screenshots/v0.8.0/06-portal-loyalty-referral.png)

### 6. Autonomous AI Growth Briefings (100% Human-in-the-Loop)
Surface RFM at-risk waves and slow-moving WMS overstock with evidence counts and estimated revenue impact — creating draft-only plans that a human must review and publish.

![AI Growth Briefings — 100% Human-in-the-Loop](./docs/screenshots/v0.8.0/07-ai-growth-briefings.png)

### 7. Fatigue Cap 2.0 — Cross-Channel Frequency Governance
Enforce shared 24h / 7d / 30d and per-channel caps across Email, SMS, and Customer Portal with quiet hours, automatic deferral, transactional exemptions, and a live decision audit log.

![Fatigue Cap 2.0 — Cross-Channel Frequency Governance](./docs/screenshots/v0.8.0/08-fatigue-cap-settings.png)

---

## Requirements and scope

> **Minimum version requirement:** `v0.8.0` requires **Open Mercato `>= 0.12.0` (`v0.12+` only)** and **Node.js `>= 24`**. Apps still running Open Mercato `0.11.x` should stay on `v0.3.0`.

| Capability | `customers` | `sales` | `catalog` + `wms` | `cart` / `promotions` / `portal` |
| :--- | :---: | :---: | :---: | :---: |
| Broadcasts, Forms & DOI, Static Lists, Email Studio, Journey Canvas, Holdout Lift, Approvals, **AI Growth Briefings**, **Fatigue Cap 2.0** | ✅ | | | |
| **True Net Paid Revenue Attribution**, **ERP Retention Cohorts**, **Predictive LTV/Churn**, **Loyalty Order Earn & Return Clawback**, Active-Deal Guard | ✅ | ✅ | | |
| **Zero-Party Quizzes with Live WMS Stock Picker**, Product cards, Price-Drop & Back-in-Stock, **Live WMS Stock Guardrails**, **WMS Overstock Briefings** | ✅ | | ✅ | |
| **1:1 Promotion Coupons & Loyalty Reward Redemption**, Abandoned Cart & Failed Checkout Recovery, **Customer Portal Banners, Preferences, Snooze & Loyalty Card** | ✅ | ✅ | | ✅ |

When optional modules are absent, the module degrades gracefully and **Overview** reports which capabilities are unavailable.

**Channels.** Customer-facing channels support **Email** (including NPS surveys), **SMS** (`send_sms`), and **Customer Portal In-App Messaging & Loyalty Cards** (`send_portal_message` + portal widgets). Internal & system actions include **Internal Staff Push** (`notify_staff_push` with throttling), **HTTP / Webhook** (`http_webhook` with SSRF guard), CRM actions (**Create deal**, **Create task**, **Add note**), in-app colleague notifications (*Tell a colleague*), and outbound signals (*Signal an outside system*).

**Current limits (`v0.8.0`):**
- No WhatsApp channel yet.
- No external customer-facing Web Push or mobile push yet (`notify_staff_push` is strictly for internal staff alerts).
- Price-drop and back-in-stock watch subscriptions are created via API by your storefront, while alert checking and batch sending are managed from the backoffice **Price watches** screen.

**Languages:** English, Polish, German, Spanish, and Korean.

---

## Installation

Install the published npm package into your Open Mercato `v0.12+` app:

```bash
npx create-mercato-module install @piotrkarwatka/marketing-automation
```

Or link the module from GitHub:

```bash
npx create-mercato-module link pkarw/marketing-automation
```

Manual alternative:

```bash
yarn add @piotrkarwatka/marketing-automation
yarn mercato module enable @piotrkarwatka/marketing-automation --allow-third-party
yarn generate
yarn db:migrate
```

### Environment variables

Set these in your Open Mercato app's `.env` before sending live campaigns:

```bash
OM_MARKETING_TRACKING_SECRET="replace-with-32-plus-char-random-secret"
APP_URL="https://your-open-mercato-domain.example"
```

Optional variables: `OM_MARKETING_TRACKING_SECRET_PREVIOUS` (zero-downtime key rotation), `OM_MARKETING_ESP_RESEND_SECRET`, `OM_MARKETING_ESP_POSTMARK_SECRET`, `OM_MARKETING_SMS_ACCOUNT_SID`, `OM_MARKETING_SMS_AUTH_TOKEN`, `OM_MARKETING_SMS_FROM`, `OM_MARKETING_WEBHOOK_SECRET_<NAME>`, and Open Mercato's `TENANT_DATA_ENCRYPTION=true` + `LOOKUP_HASH_PEPPER` when tenant encryption is enabled.

---

## Your first campaign in 10 minutes

1. Open **Marketing → Overview** and confirm your Brand Kit, default sender, and active optional modules (`sales`, `catalog`, `wms`, `promotions`, `portal`).
2. Configure **Settings → Frequency Governance 2.0** to set your shared Email + SMS + Portal caps and quiet hours.
3. Launch a **Zero-Party Quiz** under **Acquisition and programs → Quizzes** (link Catalog SKUs with live WMS stock) or configure **Loyalty & VIP Tiers** under **Loyalty and referrals**.
4. Pick one of the **18 built-in templates** (e.g. *Welcome series*, *Abandoned cart recovery*, or *Closed-lost win-back*) or open **Overview → AI Growth Briefings** to turn a live ERP/WMS opportunity into a draft campaign.
5. Run **Pre-Flight Guardrails**, send a test email, and publish (or submit for maker-checker review if Enterprise Review mode is enabled).

---

## Built-in templates

Marketing Automation ships with **18 ready-to-use journey templates**:

| Lifecycle stage | Included templates |
| :--- | :--- |
| **Acquisition & Onboarding** | Welcome series (`welcome`), Closed-won onboarding (`closed-won-onboarding`) |
| **Cart & Checkout Recovery** | Abandoned cart recovery (`abandoned-cart`), Failed checkout recovery (`failed-checkout`), B2B cart approval nudge (`b2b-cart-approval`) |
| **Post-Purchase & Retention** | Post-purchase follow-up (`post-purchase`), Post-delivery review (`post-delivery-review`), Review request (`review-request`), NPS follow-up (`nps-follow-up`), Replenishment (`replenishment`), Cross-sell (`cross-sell`), Reorder reminder (`reorder`) |
| **Win-Back & B2B Sales** | Customer win-back (`win-back`), Closed-lost win-back (`closed-lost-win-back`), Expiring quote follow-up (`expiring-quote`), Credit limit alert (`credit-limit-alert`) |
| **Promotions & Milestones** | A/B promo broadcast (`ab-promo`), Birthday reward (`birthday`) |

---

## Consent, GDPR and deliverability

- **Strict opt-in & Double Opt-In:** hosted forms, quizzes, and CSV imports enforce explicit consent and never overwrite an existing `Unsubscribed` status.
- **RFC 8058 One-Click Unsubscribe & Customer Portal Preference Center:** every marketing email includes signed `List-Unsubscribe` / `List-Unsubscribe-Post` headers and links to the Customer Portal preference center (per-brand consents, 30-day Snooze, and consent audit history).
- **Full `56/56` table GDPR & Tenant Encryption:** `privacy.ts` and `data-exit.ts` cover all 56 module tables for subject export, anonymization, and erasure; `encryption.ts` encrypts 12 PII/free-text entities with AES-GCM + keyed blind-index hashes and documents all 44 non-PII tables.
- **Deliverability Health:** native bounce and complaint webhooks for Resend, Postmark, and Amazon SES automatically suppress hard bounces and complaints.

---

## Troubleshooting

- **Quizzes hide certain SKUs on the public page:** the live WMS stock check hides SKUs with zero available stock. Check stock levels in **WMS** or verify the product is published in **Catalog**.
- **AI Growth Briefings shows "Collecting a 14-day baseline":** anomaly detection waits for 14 daily predictive snapshots before firing automatic alerts; use **Scan now** to inspect immediate RFM and WMS overstock signals.
- **Messages are deferred instead of sent immediately:** check **Settings → Frequency Governance 2.0** (shared 24h/7d/30d caps, per-channel caps, and quiet hours) and inspect the live decision log for `7d_cap_reached` or `quiet_hours` entries.
- **Tenant encryption errors after upgrading:** run `yarn db:migrate` to apply `Migration20261220120000_marketing_encryption_backfill` and `Migration20261221130000_marketing_v080_encryption_backfill`, and ensure `LOOKUP_HASH_PEPPER` is set when `TENANT_DATA_ENCRYPTION=true`.

---

## For developers

<details>
<summary><strong>Module inventory (v0.8.0), local development &amp; marketplace metadata</strong></summary>

### Module inventory (`v0.8.0`)

| Area | Verified count / details (`v0.8.0`) |
| :--- | :--- |
| **MikroORM entities** | **56** entities (+11 in `v0.8.0`: quizzes, loyalty configs/tiers/rewards/accounts/ledger/redemptions, growth recommendations, fatigue policies/decisions) |
| **PostgreSQL migrations** | **18** migrations (including `Migration20261221120000_marketing_v080` and both AES-GCM encryption backfill migrations) |
| **API surface** | **129** route files / **173** HTTP handlers |
| **UI screens & widgets** | **40** backoffice pages, **4** public/portal frontend pages (`/[orgSlug]/quiz/[slug]`, `/embed/[slug]`, `/[orgSlug]/lp/[slug]`, `/[orgSlug]/portal/marketing-preferences`), **1** dashboard widget, **5** injection widgets across **7** slots (`person`, `company`, `deal`, `portal:home:before`, `portal:dashboard:before`, `portal:dashboard:sections`, `portal:profile:after`) |
| **Journey & Email Studio** | **20** built-in step types, **18** built-in campaign templates, **10** Email Studio blocks, **16** Pre-Flight Guardrails (9 blockers + 7 warnings) |
| **Background processing** | **7** BullMQ workers, **61** event subscribers |
| **AI / MCP & Copilot** | **60** MCP tools across **7** packs (+13 new in `strategist-pack.ts`), **7** rich AI Copilot cards (+1 new: `GrowthPlanCard`) |
| **RBAC ACL flags** | **17** granular `marketing_automation.*` permissions |
| **Privacy & Encryption** | **56/56** tables in `privacy.ts` + `data-exit.ts`; **12** AES-GCM encrypted PII entities + **44** documented non-PII tables in `encryption.ts` |
| **Internationalization** | **5** locale bundles: `en`, `pl`, `de`, `es`, `ko` (**2,377** keys each) |
| **Package contents** | npm `files` contains `src`, `dist`, `types`, `build.cjs`, `README.md`, and `LICENSE`; `docs/` is excluded from the npm tarball |

### Local development

```bash
npm ci
npm run typecheck
npm run build
npm test                 # Jest unit suite + dist contract tests
npm run test:encryption  # Unit suite with TENANT_DATA_ENCRYPTION=true
npm run check:privacy    # Verifies 56/56 privacy, data-exit & encryption coverage
```

Link a built tree into a local Open Mercato app with:

```bash
npx create-mercato-module link /path/to/your-mercato-app
```

### Marketplace and publishing

The package follows the `create-mercato-module` format (`formatVersion: 1`) and can be listed on the [Open Mercato Modules Marketplace](https://www.openmercato.com/run/modules).

```yaml
id: marketing-automation
name: Marketing Automation
npm: "@piotrkarwatka/marketing-automation"
github: pkarw/marketing-automation
category: marketing-loyalty
```

`.github/workflows/publish.yml` publishes with npm Trusted Publishing (OIDC). Publish by bumping `package.json` and pushing a matching tag (e.g. `v0.8.0`).

</details>

---

## Credits and license

Originally designed and built for Open Mercato by **Michał Per** (`@michalper`) with contributions from the Open Mercato community, extracted and maintained as an independent Open Mercato marketplace module.

Released under the [MIT License](./LICENSE).
