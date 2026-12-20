<div align="center">

# Marketing Automation for Open Mercato

**v1.0.0 GA — Industry Playbooks, Rich Omnichannel, Frozen SDK & High-Volume SLA**

**Install an industry playbook as safe drafts in under 60 seconds, send WhatsApp / Customer Web Push / Rich In-App through the frozen SDK `1.0.0`, explore OpenAPI 3.1 and signed webhooks, and watch p50/p95/p99 with AIMD auto-backpressure — on top of v0.12.0 Migration Studio, journey versioning, sender pools and compliance; v0.11.0 Guided Tours, Operations & DLQ; v0.10.0 one-click channels and the public SDK; and the full v0.1–v0.9 platform. Native inside Open Mercato `v0.12+` with full `87/87` table privacy, data-exit, and AES-GCM tenant encryption compliance.**

[![CI](https://github.com/pkarw/marketing-automation/actions/workflows/ci.yml/badge.svg)](https://github.com/pkarw/marketing-automation/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Open Mercato](https://img.shields.io/badge/Open%20Mercato-%3E%3D0.12.0%20(v0.12%2B%20only)-0f172a.svg)](#requirements-and-scope)
[![Locales](https://img.shields.io/badge/locales-en%20%7C%20pl%20%7C%20de%20%7C%20es%20%7C%20ko-6366f1.svg)](#for-developers)

[Live Landing Page](https://pkarw.github.io/marketing-automation/) · [Product Demo](#product-demo) · [Why Open Mercato Marketing Automation?](#why-open-mercato-marketing-automation-vs-klaviyo-hubspot-customerio-brevo--mautic) · [What's new in v1.0.0 GA](#whats-new-in-v100-ga) · [What's new in v0.12.0](#whats-new-in-v0120) · [What's new in v0.11.0](#whats-new-in-v0110) · [What's new in v0.10.0](#whats-new-in-v0100) · [Full platform catalog](#full-platform-catalog-v010--v100-ga) · [Screenshots](#screenshots) · [Requirements](#requirements-and-scope) · [Install](#installation) · [First campaign in 10 minutes](#your-first-campaign-in-10-minutes) · [Templates](#built-in-templates) · [Consent, GDPR & Deliverability](#consent-gdpr-and-deliverability) · [Troubleshooting](#troubleshooting) · [For developers](#for-developers)

</div>

## Product Demo

<div align="center">

<a href="./docs/videos/marketing-automation-v1.0.0-demo.mp4"><img src="./docs/videos/v1.0.0-thumbnail.png" alt="Marketing Automation v1.0.0 GA — industry playbooks, WhatsApp / Customer Web Push / Rich In-App, frozen SDK and OpenAPI 3.1, and the SLA console. Click to watch the demo." width="100%" /></a>

**[▶ Watch the v1.0.0 GA product demo](./docs/videos/marketing-automation-v1.0.0-demo.mp4)** · [v0.12.0 demo](./docs/videos/marketing-automation-v0.12.0-demo.mp4) · [v0.11.0 demo](./docs/videos/marketing-automation-v0.11.0-demo.mp4) · [v0.10.0 demo](./docs/videos/marketing-automation-v0.10.0-demo.mp4)

Prefer a quick look? [Watch the silent overview loop](./docs/videos/marketing-automation-v0.10.0-hero-loop.mp4) · [Live landing page](https://pkarw.github.io/marketing-automation/) ([source](./docs/landing/index.html))

</div>

---

## Why Open Mercato Marketing Automation vs Klaviyo, HubSpot, Customer.io, Brevo & Mautic

External marketing clouds sit outside your ERP, accounting ledger, warehouse, CRM, and customer portal — forcing you to maintain brittle contact syncs, send upsells to B2B accounts with overdue invoices, paste stale product and quote data into emails, trust self-attributed gross revenue, and pay steep per-contact SaaS tiers as your audience grows. **Open Mercato Marketing Automation runs natively inside your Open Mercato `v0.12+` instance**, directly on your live **CRM, Sales (Orders, Quotes, Invoices, Payments, Shipments), Catalog, WMS, and Customer Portal** data.

| Capability | Open Mercato Marketing Automation (`v0.10.0`) | Klaviyo / HubSpot / Customer.io / Brevo | Mautic (self-hosted) |
| :--- | :--- | :--- | :--- |
| **Zero-ETL ERP, CRM, Sales, Catalog & WMS** | Native inside Open Mercato `v0.12+` — reads live People, Companies, Deals, Orders, **Quotes, Invoices, Shipments**, Catalog, WMS stock & Customer Portal with zero external sync | Brittle Zapier / webhook / ETL pipelines that duplicate contact, order, and invoice state | External CRM/ERP sync plugins required |
| **Pricing & Audience Scaling** | **Zero per-contact SaaS tax** — MIT-licensed, self-hosted inside your Open Mercato instance | Escalating per-contact / active-profile tiers ($1,500+/mo at scale) | Self-hosted, but separate infrastructure and maintenance stack |
| **B2B Quote-to-Cash & Overdue Invoice Guard** | Native **Overdue Invoice Guard** pauses promotional/upsell sends (per person or whole B2B company) while overdue invoices exist, plus 3 B2B Quote-to-Cash templates | Requires custom ERP-to-ESP syncs and brittle suppression workarounds | Not built in |
| **Optimization & Live ERP Email Blocks** | **Thompson Sampling Multi-Armed Bandit** (optimizing for net revenue, conversions, or clicks with configurable exploration floor) + **5 Live ERP Connected Content blocks** (Quotes, Invoices, Shipments, Renewals, Live SKU Price & Stock) | Bandit optimization locked to enterprise tiers; live ERP blocks require custom API webhooks per send | Basic A/B testing only; no live ERP blocks |
| **True Net Paid Revenue & Holdout Lift** | **Zero-ETL True Net Paid Revenue** (paid orders minus returns/cancellations + B2B won deals with FX) + **Global Holdout Groups** proving incremental lift | Self-attributed gross order value; holdout lift locked to top-tier enterprise add-ons | No native ERP revenue attribution or holdout lift |
| **Enterprise Deliverability & GDPR/PKE Proof** | Native **Domain Warmup** ramp & bounce/spam brakes, **Smart Sunset** (with Apple MPP < 2s filter), **1-Click GDPR/PKE Audit Packs** (signed JSON ZIP / PDF), and `69/69` table privacy + AES-GCM encryption | Warmup & sunsetting require manual list engineering; DSAR proof requires manual exports across multiple tools | Manual list hygiene; no signed GDPR/PKE proof packs or tenant AES-GCM maps |
| **Consent-Gated Paid Ad Audience Sync** | Native **Meta Ads, Google Ads, LinkedIn Ads & Signed Webhook** delta sync using SHA-256 hashed identifiers — automatically filtering unconsented, suppressed, holdout, and erased contacts | Available on higher tiers, rarely integrated with ERP holdouts or Overdue Invoice Guard | Third-party plugins only |
| **One-Click Channels, Ecosystem Connectors & Public SDK** | Native Email/SMS provider wizards with live DNS, Slack Block Kit, Teams Adaptive Cards, n8n/Make/Zapier recipes, signed inbound endpoints, GA4/PostHog bridges, Global UTM, and a public `./sdk` for custom steps, blocks, channels and segments | Channel setup and iPaaS recipes usually live outside the ESP; custom journey steps need vendor professional services | Plugins exist, but DNS wizards, signed inbound tokens and a typed SDK are not first-class |
| **Agent-Native AI & MCP (100% HITL)** | **82 MCP tools across 9 packs** + **13 rich AI Copilot cards** on `@open-mercato/ai-assistant` — AI drafts plans, segments, bandits, warmup, ad-sync and integration proposals; humans approve and publish | Closed proprietary copilots without open MCP tool packs or ERP-wide context | No native MCP or AI Copilot card architecture |
| **Enterprise Security, CommandBus Undo/Redo & Atomic Writes** | Staff mutations go through CommandBus with ActionLog undo/redo, advisory locks, SSRF-safe outbound HTTP, timing-safe token compares, OpenAPI docs, and AES-GCM encryption maps | Audit trails and undo are typically add-on or export-only | Self-hosted logs without a first-class undo bus |

---

## What's new in v1.0.0 GA

### 1. Industry Playbook & Blueprint Gallery
- 12 curated packs across E-commerce, B2B, SaaS and Retail, with Preview-Before-Install, draft-first install, HITL uninstall, and PII-free blueprint export/import.

### 2. Rich Omnichannel Adapter Pack
- WhatsApp Business Cloud with HSM sync and a 24h window guard, Customer Web Push on `marketing_push_subscriptions` with 410 Gone pruning, and Rich In-App banners / slide-ins / modals.

### 3. Frozen Public API & SDK 1.0.0
- OpenAPI 3.1, webhook catalog and HMAC playground, SemVer freeze, and `/api/marketing-automation/v1/*` read contracts.

### 4. High-Volume SLA & AIMD Auto-Backpressure
- p50/p95/p99 console, local-queue degradation, emergency AIMD override, GA benchmark targets and a `v0.x → v1.0.0` upgrade checklist.

### 5. Verified quality
- **2,070** unit tests, **20** contract tests, **2,070** encryption tests (`TENANT_DATA_ENCRYPTION=true`), **51** security tests, **22** atomicity tests.
- **29/29** live Playwright E2E specs (`TC-MA-050`–`TC-MA-058`) on Open Mercato `v0.12` with `TENANT_DATA_ENCRYPTION=true`.
- **87** tables with 100% privacy, data-exit and encryption coverage; **704** encryption maps; **228** OpenAPI routes.
- **5** locales × **3,502** i18n keys (`en`, `pl`, `de`, `es`, `ko`); **9** permanent CI gates; **109** MCP tools.

## What's new in v0.12.0

### 1. 1-Click Migration Studio
- Klaviyo, Mailchimp, Brevo and HubSpot via API keys in the integrations vault or ZIP/CSV/JSON upload.
- Suppression-first import, dry-run conflict preview, variable transpiler, chunked progress and rollback that keeps imported suppressions.

### 2. Journey versioning, shadow-run and canary
- Immutable journey versions, visual diffs, Shadow-Run on a no-op transport, six synthetic personas and deterministic canary weights with 1-click rollback.

### 3. Sender pools, BIMI/VMC and bounce-spike circuit breaker
- Transactional vs marketing pools, BIMI/VMC status, cached Postmaster/SNDS reputation, and auto-pause that never stops transactional mail.

### 4. Enterprise compliance and encryption readiness
- Read-only `/backend/marketing/compliance` with privacy, encryption, data-exit, RBAC/SSO and PII-retention gates plus a 0-PII PDF/JSON export.

## What's new in v0.11.0

### 1. Native `@open-mercato/guided-tours` Onboarding
- **5 interactive tours, 23 steps** anchored with `data-tour` attributes (setup, channels, consents/privacy undo and more), launched from `/backend/marketing/setup`.
- **Graceful fallback with zero hard dependency** — the module works unchanged when the guided-tours package is absent.

### 2. Production Depth & Reliability
- **Quiet Hours + timezone cascade** `contact → brand → organization → UTC`, saved through CommandBus with ActionLog **Undo**, plus a simulator.
- **Operations & DLQ replay** — abandoned BullMQ jobs land in a dead-letter queue you can replay; **rejected ESP HMAC webhooks** are logged.
- **Production Readiness score** and a 3-minute setup wizard at `/backend/marketing/readiness`.
- **Instant Revenue Waterfall** — one local-FX SQL query instead of live rate lookups (from over 60 s to ~58 ms).
- Localized dates and Frequency Governance 2.0 reason labels in all 5 locales.

### 3. Verified quality
- **2,030** unit tests, **20** contract tests, **43** security tests, **20** live-Postgres atomicity tests, **173** OpenAPI routes, **9** automated CI gates.
- **23/23** live Playwright E2E (`TC-MA-050`–`TC-MA-056`) on Open Mercato `v0.12` with `TENANT_DATA_ENCRYPTION=true`.

## What's new in v0.10.0

### 1. One-Click Email & SMS Provider Wizards + Live DNS Verification
- **9 providers:** Resend, AWS SES, SMTP, Postmark, SendGrid, Mailgun, Twilio, Vonage and SMSAPI, each with a 3-step wizard, masked credentials, connection tests and Connect/Disconnect.
- **Live SPF / DKIM / DMARC** checks in the email wizard, with SMS step 3 labelled **Test and activate**.

### 2. Ecosystem Connectors
- **Slack Block Kit** and **Microsoft Teams Adaptive Cards** as journey steps, plus n8n, Make and Zapier webhook recipes with downloadable JSON blueprints.
- **Signed inbound endpoints** that survive reload, HMAC-SHA256 outbound signatures, delivery logs and 1-click retry.

### 3. Public Extensibility SDK
- Package exports `./sdk`, `./sdk/server` and `./sdk/client` with `registerMarketingStep`, `registerEmailBlock`, `registerChannelProvider` and `registerSegmentSource`.
- Inspector at `/backend/marketing/extensions` with enablement toggles, health checks and graceful degradation when an extension is missing.

### 4. Analytics & Attribution Bridges
- **GA4 Measurement Protocol** and **PostHog** server-side bridges that respect marketing consent.
- **Global UTM Auto-Tagging** with a live URL preview and RFC 8058 unsubscribe / DOI safety.

### 5. Core-parity hardening on Open Mercato `v0.12+`
- Staff writes go through **CommandBus** with undo/redo, decryption helpers, advisory locks, OpenAPI docs and UI mutation guards.
- **74/74** tables covered in privacy, data-exit and encryption maps.

## Full platform catalog (v0.1.0 → v1.0.0 GA)

- **v0.1–v0.3:** Visual Journey Canvas, Broadcasts, Dynamic Segments, Lead Scoring, Brand Kit, Email Studio, Strict Opt-In and RFC 8058 one-click unsubscribe.
- **v0.4:** Deep CRM tabs, Forms Studio, Double Opt-In, Static Lists, ESP webhooks, HTTP/Webhook and SMS steps.
- **v0.5:** True Net Paid Revenue Attribution, Back-in-Stock, Price-Drop, WMS stock guardrails, RFM, ABM buying groups.
- **v0.6:** Native coupons, abandoned-cart recovery, Email Studio 2.0, Customer Portal banners, staff push.
- **v0.7 / v0.7.1:** Holdout lift, cohorts, send-time optimization, approvals, multi-brand, privacy/GDPR, data-exit and encryption maps.
- **v0.8:** Zero-party quizzes, Loyalty and Referral 2.0, AI Growth Strategist, Fatigue Cap 2.0.
- **v0.9:** B2B Quote-to-Cash, Overdue Invoice Guard, Multi-Armed Bandit, Live ERP blocks, Domain Warmup, Smart Sunset, GDPR/PKE audit packs, Paid Ad Audience Sync.
- **v0.10:** One-click Email/SMS wizards, live DNS, Slack/Teams/n8n/Make/Zapier, public SDK, GA4/PostHog and Global UTM.
- **v0.11:** Native Guided Tours (5 tours, 23 steps), Quiet Hours + timezone cascade, Operations & DLQ replay, ESP webhook rejection log, Production Readiness, instant local-FX Revenue Waterfall.
- **v0.12 RC:** 1-Click Migration Studio, Journey Versioning + Shadow-Run + Canary, Sender Pools + BIMI/VMC, Enterprise Compliance Center.
- **v1.0.0 GA:** Industry Playbooks and PII-free blueprints, WhatsApp + Customer Web Push + Rich In-App, frozen SDK/OpenAPI 3.1, SLA console with AIMD auto-backpressure.
- **Always on:** CommandBus undo/redo, AES-GCM tenant encryption, atomic transactions, 5 locales, and Open Mercato `v0.12+` only.

## What's new in v0.9.0

### 1. B2B Quote-to-Cash & Overdue Invoice Guard
- **Overdue Invoice Guard (`Settings → General`):** automatically pauses promotional and upsell campaigns whenever a customer has an unpaid invoice past its due date, while letting transactional, dunning, and Double Opt-In mail through. Configure **days after due date**, **minimum outstanding amount**, scope (**whole B2B company and linked people** or **only the person on the order**), quote follow-up exemption, and on-demand **Check now** refresh.
- **3 new B2B Quote-to-Cash journey templates:** *B2B Quote Follow-Up and Expiry* (`b2b_quote_followup`), *Soft Invoice Dunning* (`soft_invoice_dunning`), and *Recurring Order Renewal and Retention* (`recurring_order_renewal`) — bringing the built-in library to **21 templates**.
- **Full operator visibility:** Overdue Invoice Guard holds surface in contact explanations (`/explain`), CRM contact cards, and Paid Ad Audience Sync filtering.

### 2. Multi-Armed Bandit (Thompson Sampling) & 5 Live ERP Connected Content Blocks
- **Intelligent Selection (Multi-Armed Bandit):** Thompson Sampling automatically reallocates campaign split traffic toward the leading variant using a **Beta-Binomial posterior** (clicks / conversions) or **Normal-Gamma posterior** (net revenue per recipient). Every arm retains a configurable **exploration floor** (default `10%`, min sample `100`, min conversions `15`), with scheduled weight updates, a collapsible **Weight history** audit log, and 1-click **Lock winner**.
- **5 Live ERP Connected Content Blocks in Email Studio 2.0:** drag and drop live Open Mercato ERP data straight into emails (batched at send time via `preloadErpForCustomers` with graceful fallback):
  1. **Open quote details** (`erp_quote_summary`) — quote number, validity date, line items, net/gross totals, and acceptance link.
  2. **Invoice and payment status** (`erp_invoice_status`) — invoice number, due date, paid/outstanding status.
  3. **Shipment status** (`erp_shipment_tracking`) — carrier, tracking status, and delivery details.
  4. **Next renewal** (`erp_recurring_order`) — upcoming recurring order date, items, and renewal value.
  5. **Live SKU price and stock** (`erp_catalog_live_sku`) — real-time Catalog pricing and WMS availability.
- **ERP data simulator:** preview every ERP block inside Email Studio 2.0 across **Sample**, **Fallback**, and **Live contact** modes before publishing.

### 3. Enterprise Deliverability Ops: Domain Warmup, Smart Sunset & 1-Click GDPR/PKE Audit Packs
- **Domain Warmup (`Settings → Deliverability → Domain warmup`):** cap daily promotional volume per sending channel (`conservative` +20%/day, `standard` +35%/day, or `custom` rate, starting from 200/day up to target volume) with automatic **bounce-rate (2%) and spam-complaint (0.1%) safety brakes**, engaged-recipient prioritization, and live daily progress charts.
- **Smart Sunset (`Settings → Deliverability → Smart Sunset`):** automatically detect inactive contacts while **ignoring Apple Mail Privacy Protection (MPP) opens under 2 seconds**, excluding recent buyers, VIP loyalty members, and contacts with open CRM deals. Preview impact with **Preview dry-run**, enroll contacts in an optional **Win-back journey**, and suppress non-responders after the win-back window.
- **1-Click GDPR / PKE Audit Packs (`Settings → Privacy and compliance`):** generate tamper-evident proof packs for **One contact (DSAR)** or the **Whole organization** in **Audit ZIP (signed JSON)** or **PDF** format with SHA-256 verification checksums. After erasure, the module retains only an irreversible SHA-256 suppression hash (`reason: legal_retention`) so the erased person is never mailed or advertised to again.

### 4. Native Paid Ad Audience Sync (Meta, Google, LinkedIn & Signed Webhook)
- **4 native destinations (`Audience → Ad audience sync`):** connect **Meta Ads**, **Google Ads**, **LinkedIn Ads**, or a **Signed Webhook** (HMAC-SHA256 signed JSON payload) and bind any dynamic segment with **Include** or **Exclude** sync rules.
- **Privacy-first delta sync:** only **SHA-256 hashed identifiers** leave your Open Mercato instance, and every sync run automatically filters out contacts without `ads` consent, contacts in active **Global Holdout Groups**, suppressed/erased contacts, and overdue-invoice holds — logging exact `Added`, `Removed`, and `Filtered` counts per delta run.

### 5. Full Open Mercato `v0.12.0+` Privacy, Data-Exit & AES-GCM Tenant Encryption Compliance (`69/69`)
- **`69/69` module tables** covered and test-verified across `privacy.ts`, `data-exit.ts`, and `encryption.ts` (**14 AES-GCM encrypted PII/secret/free-text entities** with keyed lookup hashes + **55 explicitly documented non-PII tables**), including encrypted `marketing_gdpr_audit_export.payload` and `marketing_ad_sync_connection.webhook_secret`.
- Verified end-to-end with `TENANT_DATA_ENCRYPTION=true` on Open Mercato `v0.12.0`, **71 MCP tools** (+11 new in `v090-pack.ts`), **10 AI Copilot cards** (+3 new: `BanditReportCard`, `DeliverabilityPlanCard`, `AdSyncProposalCard`), **20 RBAC ACL flags** (+3 new), and **5 locales × 2,558 i18n keys**.

<details>
<summary><strong>Everything included from v0.3.0 – v0.8.0</strong></summary>

- **v0.8.0:** Zero-Party Data Quizzes with live Catalog + WMS stock picker & public/embeddable quiz pages, Loyalty & Referral 2.0 (VIP tiers, reward catalog, Customer Portal loyalty card), Autonomous AI Growth Strategist (100% HITL briefings), Fatigue Cap 2.0 cross-channel frequency governance.
- **v0.7.0:** Global Holdout Groups & True Incremental Lift, ERP Retention Cohorts + Predictive LTV/Churn + Explainable Send-Time Optimization (7×24 heatmap with Apple MPP filter), Enterprise Campaign Approval Workflows & 16 Pre-Flight Guardrails, Multi-Store / Multi-Brand Workspace Isolation.
- **v0.6.0:** Native 1:1 Dynamic Promotion Coupons & Abandoned Cart / Failed Checkout Recovery with Coupon ROI attribution, Email Studio 2.0 conditional visibility & Media Library Picker, Customer Portal in-app banners & 30-day Snooze, CRM Service Guard & Internal Staff Push.
- **v0.5.0:** Zero-ETL True Net Paid Revenue Attribution (FX-aware, B2C Orders vs B2B Won Deals), Commerce Intelligence (Back-in-Stock, Price-Drop 2.0, Live WMS Send-Time Stock Guardrails, RFM & Replenishment), ABM Buying-Group & Sales-Reply Auto-Pause.
- **v0.4.0:** Deep CRM Symbiosis (Marketing tab on Person/Company/Deal, Active-Deal Smart Guard, CRM journey steps), Forms Studio split-view + hosted landing pages + Double Opt-In, Static Lists & 4-step CSV import, Deliverability Health (Resend/Postmark/SES webhooks), HTTP/Webhook step with SSRF guard, SMS step with GSM-7/UCS-2 counter.
- **v0.3.0:** Visual Journey Canvas, Broadcasts, Dynamic Segments, Lead Scoring, Brand Kit, Strict Opt-In & RFC 8058 One-Click Unsubscribe, native Open Mercato GDPR export/erasure & blind-index email lookup.

</details>

---

## Screenshots

### v1.0.0 GA — Playbooks, Omnichannel, Developers API & SLA
![Playbook and blueprint gallery](./docs/screenshots/v1.0.0/01-playbook-gallery.png)
![WhatsApp, Customer Web Push and Rich In-App](./docs/screenshots/v1.0.0/03-omnichannel-whatsapp-push-inapp.png)
![Developers API and webhook playground](./docs/screenshots/v1.0.0/04-developers-api-webhooks.png)
![SLA console, AIMD and GA benchmark](./docs/screenshots/v1.0.0/05-sla-aimd-benchmark.png)

### v0.12.0 — Migration Studio, Journey Versioning, Sender Pools & Compliance
![Migration Studio](./docs/screenshots/v0.12.0/01-migration-studio.png)
![Journey shadow-run and canary](./docs/screenshots/v0.12.0/03-journey-shadow-run-canary.png)
![Sender pools and BIMI](./docs/screenshots/v0.12.0/04-sender-pools-bimi.png)
![Compliance center](./docs/screenshots/v0.12.0/05-compliance-center.png)

### v0.11.0 — Native Guided Tours & Production Depth
![Guided tours launcher](./docs/screenshots/v0.11.0/01-guided-tours-launcher.png)
![Active guided tour on Channels](./docs/screenshots/v0.11.0/02-guided-tour-active-channels.png)
![Production Readiness score](./docs/screenshots/v0.11.0/07-production-readiness.png)
![Revenue Waterfall](./docs/screenshots/v0.11.0/08-revenue-waterfall.png)

### v0.10.0 — One-Click Integrations, Ecosystem Connectors, SDK & Analytics
![Configured email providers](./docs/screenshots/v0.10.0/01-channels-email-configured.png)
![Email wizard with live DNS verification](./docs/screenshots/v0.10.0/02-wizard-dns-live.png)
![SMS provider gallery](./docs/screenshots/v0.10.0/02d-channels-sms.png)
![Slack and Teams ecosystem connectors](./docs/screenshots/v0.10.0/03-ecosystem-slack-teams.png)
![Ecosystem delivery log with 1-click retry](./docs/screenshots/v0.10.0/04b-ecosystem-deliveries-retry.png)
![Public SDK extensions inspector](./docs/screenshots/v0.10.0/05-extensions-inspector.png)
![GA4 and PostHog analytics bridges](./docs/screenshots/v0.10.0/06b-analytics-ga4-posthog-configured.png)
![Journey Slack notification inspector](./docs/screenshots/v0.10.0/07b-journey-notify-slack-config.png)

### Marketplace screens (v0.3.0, preserved)
![Email Studio WYSIWYG](./docs/screenshots/01-email-studio-wysiwyg.png)
![Journey Canvas 2.0](./docs/screenshots/07-journey-canvas-2.0.png)
![Broadcast wizard review](./docs/screenshots/04b-broadcast-wizard-review.png)
![Journey stopped-early results](./docs/screenshots/08-journey-stopped-early-results.png)

### v0.9.0 — B2B, Bandit, Deliverability & Ad Sync
### 1. Overdue Invoice Guard & Frequency Governance (`Settings → General`)
![Overdue Invoice Guard configuration in Settings](./docs/screenshots/v0.9.0/01-settings-invoice-guard.png)

### 2. Multi-Armed Bandit (Thompson Sampling) & Weight History (`Campaigns → Results`)
![Multi-Armed Bandit Intelligent Selection and weight history](./docs/screenshots/v0.9.0/03-campaigns-bandit.png)

### 3. Email Studio 2.0 — 5 Live ERP Connected Content Blocks & Simulator (`Content → Email templates`)
![Email Studio 2.0 with Open quote details ERP block and ERP data simulator](./docs/screenshots/v0.9.0/04-email-studio-erp-blocks.png)

### 4. Enterprise Deliverability — Domain Warmup Ramp & Safety Brakes (`Settings → Deliverability`)
![Domain Warmup active plan and daily volume ramp chart](./docs/screenshots/v0.9.0/05-deliverability-warmup.png)

### 5. Enterprise Deliverability — Smart Sunset with Apple MPP Filter & Dry-Run (`Settings → Deliverability`)
![Smart Sunset policy configuration with Apple MPP filter and dry-run preview](./docs/screenshots/v0.9.0/06-deliverability-sunset.png)

### 6. 1-Click GDPR / PKE Proof Packs & Legal-Retention Hashes (`Settings → Privacy and compliance`)
![Privacy and compliance 1-click GDPR and PKE audit pack generator](./docs/screenshots/v0.9.0/07-privacy-compliance-audit.png)

### 7. Native Paid Ad Audience Sync (`Audience → Ad audience sync`)
![Paid Ad Audience Sync for Meta, Google, LinkedIn and Signed Webhook](./docs/screenshots/v0.9.0/08-ad-sync.png)

---

## Requirements and scope

> **Minimum version requirement:** `v0.10.0` requires **Open Mercato `>= 0.12.0` (`v0.12+` only)** and **Node.js `>= 24`**. Apps still running Open Mercato `0.11.x` should stay on `v0.3.0`.

| Capability | `customers` | `sales` | `catalog` + `wms` | `cart` / `promotions` / `portal` |
| :--- | :---: | :---: | :---: | :---: |
| Broadcasts, Forms & DOI, Static Lists, Email Studio, Journey Canvas, **Bandit Optimization**, **Domain Warmup & Smart Sunset**, **1-Click GDPR/PKE Audit Packs**, **Paid Ad Audience Sync**, **One-Click Email/SMS**, **Slack/Teams/n8n/Make/Zapier**, **Public SDK**, **GA4/PostHog & Global UTM**, Holdout Lift, Approvals, AI Growth Briefings, Fatigue Cap 2.0 | ✅ | | | |
| **Overdue Invoice Guard**, **B2B Quote-to-Cash Templates**, **4 Sales Live ERP Blocks** (Quote, Invoice, Shipment, Renewal), True Net Paid Revenue Attribution, ERP Retention Cohorts, Predictive LTV/Churn, Loyalty Order Earn & Clawback, Active-Deal Guard | ✅ | ✅ | | |
| **Live SKU Price & Stock ERP Block**, Zero-Party Quizzes with Live WMS Stock Picker, Product cards, Price-Drop & Back-in-Stock, Live WMS Stock Guardrails, WMS Overstock Briefings | ✅ | | ✅ | |
| 1:1 Promotion Coupons & Loyalty Reward Redemption, Abandoned Cart & Failed Checkout Recovery, Customer Portal Banners, Preferences, Snooze & Loyalty Card | ✅ | ✅ | | ✅ |

When optional modules are absent, the module degrades gracefully and **Overview** reports which capabilities are unavailable.

**Channels.** Customer-facing channels support **Email** (including NPS surveys and Live ERP Connected Content), **SMS** (`send_sms`), **Customer Portal In-App Messaging & Loyalty Cards** (`send_portal_message` + portal widgets), and **Paid Ad Audience Sync** (Meta, Google, LinkedIn & Signed Webhook). Internal & system actions include **Internal Staff Push** (`notify_staff_push` with throttling), **HTTP / Webhook** (`http_webhook` with SSRF guard), CRM actions (**Create deal**, **Create task**, **Add note**), in-app colleague notifications (*Tell a colleague*), and outbound signals (*Signal an outside system*).

**Current limits (`v0.9.0`):**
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
2. Configure **Settings → General** to enable **Frequency Governance 2.0** and **Overdue Invoice Guard**, and configure a **Domain warmup** plan under **Settings → Deliverability** for any new sending domain.
3. Open **Content → Email templates** to drop **Live ERP Connected Content blocks** (such as *Open quote details* or *Live SKU price and stock*) and preview them with the **ERP data simulator**.
4. Pick one of the **21 built-in templates** (e.g. *B2B Quote Follow-Up and Expiry*, *Soft Invoice Dunning*, or *Abandoned Cart Recovery*) and enable **Intelligent Selection (Thompson Sampling)** on multi-variant splits.
5. Run **Pre-Flight Guardrails**, send a test email, and publish (or submit for maker-checker review if Enterprise Review mode is enabled).

---

## Built-in templates

Marketing Automation ships with **21 ready-to-use journey templates**:

| Lifecycle stage | Included templates |
| :--- | :--- |
| **B2B Quote-to-Cash & Account Ops** | **B2B Quote Follow-Up and Expiry** (`b2b_quote_followup`), **Soft Invoice Dunning** (`soft_invoice_dunning`), **Recurring Order Renewal and Retention** (`recurring_order_renewal`), Expiring Quote Reminder (`expiring_quote`), Credit Limit Alert (`credit_limit_alert`), B2B Cart Approval Nudge (`b2b_cart_approval`) |
| **Acquisition & Onboarding** | Welcome (`welcome`), Closed-won onboarding (`closed_won_onboarding`) |
| **Cart & Checkout Recovery** | Abandoned Cart Recovery (`abandoned_cart`), Failed Checkout Recovery (`failed_checkout`) |
| **Post-Purchase & Retention** | After the purchase (`post_purchase`), Post-Delivery Review & Care (`post_delivery_review`), Review request (`review_request`), Satisfaction check (`nps_follow_up`), Replenishment (`replenishment`), Post-purchase cross-sell (`cross_sell`), Time to reorder (`reorder`) |
| **Win-Back, Promotions & Milestones** | Win back (`win_back`), Closed-lost win-back (`closed_lost_winback`), A/B promotion test (`ab_promo`), Birthday (`birthday`) |

---

## Consent, GDPR and deliverability

- **Strict opt-in & Double Opt-In:** hosted forms, quizzes, and CSV imports enforce explicit consent and never overwrite an existing `Unsubscribed` status.
- **RFC 8058 One-Click Unsubscribe & Customer Portal Preference Center:** every marketing email includes signed `List-Unsubscribe` / `List-Unsubscribe-Post` headers and links to the Customer Portal preference center (per-brand consents, 30-day Snooze, and consent audit history).
- **1-Click GDPR / PKE Audit Packs & `69/69` Table Encryption:** `privacy.ts` and `data-exit.ts` cover all **69 module tables** for subject export, anonymization, and erasure; `encryption.ts` encrypts **14 PII/secret/free-text entities** with AES-GCM + keyed blind-index hashes and documents all **55 non-PII tables**. Post-erasure, only an irreversible SHA-256 suppression hash (`reason: legal_retention`) is kept.
- **Enterprise Deliverability Ops:** native bounce and complaint webhooks (Resend, Postmark, Amazon SES), **Domain Warmup** daily volume caps with automatic 2% bounce / 0.1% spam safety brakes, and **Smart Sunset** inactivity suppression with Apple MPP (< 2s) filtering.

---

## Troubleshooting

- **B2B contacts are skipped by promotional campaigns:** check **Settings → General → Overdue Invoice Guard** (grace days, minimum amount, and B2B company scope) and inspect the contact's `/explain` breakdown to see if an unpaid overdue invoice is holding sends.
- **Domain Warmup paused automatically:** the bounce brake (default `2%`) or spam-complaint brake (default `0.1%`) tripped on the channel. Review **Settings → Deliverability → Reputation overview** before resuming the warmup plan.
- **Paid Ad Audience Sync shows high `Filtered` counts:** contacts without explicit `ads` consent, contacts assigned to an active Global Holdout Group, suppressed/erased contacts, and overdue-invoice holds are intentionally excluded before hashing.
- **Tenant encryption errors after upgrading:** run `yarn db:migrate` to apply `Migration20261222120000_marketing_v090` and `Migration20261222130000_marketing_v090_encryption_backfill`, and ensure `LOOKUP_HASH_PEPPER` is set when `TENANT_DATA_ENCRYPTION=true`.

---

## For developers

<details>
<summary><strong>Module inventory (v0.10.0), local development &amp; marketplace metadata</strong></summary>

### Module inventory (`v1.0.0` GA)

| Area | Verified count / details (`v1.0.0`) |
| :--- | :--- |
| **MikroORM entities** | **87** entities (+4 in `v1.0.0`: playbook installs, customer Web Push subscriptions, WhatsApp HSM templates, SLA snapshots) |
| **PostgreSQL migrations** | **28** migrations (including `Migration20261226120000_marketing_v100` and `Migration20261226130000_marketing_v100_encryption_backfill`) |
| **API surface** | **228** OpenAPI routes |
| **UI screens & widgets** | **53** backoffice pages, **4** public/portal frontend pages, **1** dashboard widget, **5** injection widgets |
| **Journey & Email Studio** | **21** built-in campaign templates, Email Studio 2.0 including Live ERP blocks, plus WhatsApp and Web Push journey steps |
| **Background processing** | **5** BullMQ workers (`dispatch`, `resume`, `score-rules`, `segment-action`, `sweep`), **61** event subscribers |
| **AI / MCP & Copilot** | **109** MCP tools across **12** packs (+12 in `v1ga-pack.ts`), plus Playbook, WhatsApp HSM and SLA AIMD Copilot cards |
| **RBAC ACL flags** | **45** `marketing_automation.*` permissions plus **6** portal permissions |
| **Privacy & Encryption** | **87/87** tables in `privacy.ts` + `data-exit.ts`; **704** encryption maps; **22** AES-GCM encrypted PII/secret entities + documented non-PII tables in `encryption.ts` |
| **Internationalization** | **5** locale bundles: `en`, `pl`, `de`, `es`, `ko` (**3,502** keys each) |
| **Verified tests** | **2,070** unit + **20** contract + **2,070** encryption + **51** security + **22** atomicity; **29/29** Playwright E2E (`TC-MA-050`–`TC-MA-058`); **9** CI gates |
| **Package contents** | npm `files` contains `src`, `dist`, `types`, `build.cjs`, `README.md`, and `LICENSE`; `docs/` is excluded from the npm tarball |

### Local development

```bash
npm ci
npm run typecheck
npm run build
npm test                 # Jest unit suite + dist contract tests
npm run test:encryption  # Unit suite with TENANT_DATA_ENCRYPTION=true
npm run check:privacy    # Verifies 74/74 privacy, data-exit & encryption coverage
npm run check:commands
npm run check:openapi
npm run check:ui-guards
npm run check:decryption
npm run check:concurrency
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

`.github/workflows/publish.yml` publishes with npm Trusted Publishing (OIDC). Publish by bumping `package.json` and pushing a matching tag (e.g. `v0.10.0`).

</details>

---

## Credits and license

Originally designed and built for Open Mercato by **Michał Per** (`@michalper`) with contributions from the Open Mercato community, extracted and maintained as an independent Open Mercato marketplace module.

Released under the [MIT License](./LICENSE).
