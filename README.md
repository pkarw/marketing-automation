<div align="center">

# Marketing Automation for Open Mercato

**v0.5.0 — Revenue Attribution, Commerce Intelligence & AI Marketing Copilot**

**Prove finance-grade True Net Paid revenue across B2C Orders and B2B Won Deals, protect emails with live WMS send-time stock guardrails, orchestrate ABM buying groups with Sales-Reply Auto-Pause, and co-author drafts through 4 native AI Copilot cards — all inside your Open Mercato backoffice.**

[![CI](https://github.com/pkarw/marketing-automation/actions/workflows/ci.yml/badge.svg)](https://github.com/pkarw/marketing-automation/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Open Mercato](https://img.shields.io/badge/Open%20Mercato-%3E%3D0.12.0%20(v0.12%2B%20only)-0f172a.svg)](#requirements-and-scope)
[![Locales](https://img.shields.io/badge/locales-en%20%7C%20pl%20%7C%20de%20%7C%20es%20%7C%20ko-6366f1.svg)](#for-developers)

[Watch the demo](#watch-the-demo) · [Why Open Mercato Marketing Automation?](#why-open-mercato-marketing-automation) · [What's new in v0.5.0](#whats-new-in-v050) · [Screenshots](#screenshots) · [Requirements](#requirements-and-scope) · [Install](#installation) · [First campaign in 10 minutes](#your-first-campaign-in-10-minutes) · [Use cases](#six-things-to-launch-in-your-first-week) · [Templates](#built-in-templates) · [Consent, GDPR & Deliverability](#consent-gdpr-and-deliverability) · [Troubleshooting](#troubleshooting) · [For developers](#for-developers)

</div>

## Watch the demo

<div align="center">

<a href="./docs/videos/marketing-automation-v0.5.0-demo.mp4"><img src="./docs/videos/v0.5.0-thumbnail.png" alt="Marketing Automation v0.5.0 — Revenue Attribution, Commerce Intelligence & AI Marketing Copilot: True Net Paid revenue attribution, live WMS stock guardrails, RFM presets, ABM buying groups, Sales-Reply Auto-Pause and 4 native AI Copilot cards. Click to watch the demo." width="100%" /></a>

**[▶ Watch the v0.5.0 product demo](./docs/videos/marketing-automation-v0.5.0-demo.mp4)**

Prefer a quick look? [Watch the 20s silent overview loop](./docs/videos/marketing-automation-v0.5.0-hero-loop.mp4).

</div>

---

## Why Open Mercato Marketing Automation?

External marketing platforms sit outside your store, warehouse and CRM — forcing you to maintain fragile contact syncs, report inflated gross revenue that finance distrusts, and pay higher tiers every time your audience grows. **Open Mercato Marketing Automation runs natively inside your Open Mercato `v0.12+` instance**, directly on your live **CRM, Sales, Catalog and WMS** data.

**Four real advantages in v0.5.0:**

1. **Zero-ETL across CRM + Sales + Catalog + WMS.** Campaigns, broadcasts, RFM segments and product watches read live Open Mercato customers, deals, orders, catalog products and warehouse inventory — with no external ETL or duplicated contact database. Email Studio's **product card** enforces **live WMS send-time stock guardrails** (hide out-of-stock cards, substitute fallbacks, skip emails or show a low-stock badge), while CRM **Person**, **Company** and **Deal** cards get a native **Marketing** tab with **ABM Buying-Group** visibility, **Active-Deal Smart Guard** and **Sales-Reply Auto-Pause**.
2. **Finance-grade True Net Paid Revenue Attribution.** Instead of inflating numbers with gross placed orders, **Overview → Revenue and ROI** calculates **True Net Paid** revenue (paid totals minus refunds, excluding cancelled orders) with multi-currency FX conversion, separates **B2C Orders** from **B2B Won Deals** so the same customer is never counted twice, and brings **True Net Paid** + **RPR** directly into Broadcast A/B testing with a minimum 10-order statistical floor.
3. **Zero per-contact SaaS tax & privacy in its DNA.** Open source (MIT) and self-hosted inside your Open Mercato app — audience growth never triggers per-contact SaaS pricing tiers. Registered with Open Mercato's privacy framework for **export and erasure** (anonymize or hard delete), encrypted free-text fields, keyed HMAC **blind index** (`marketing_email_index`), **strict opt-in** by default, **RFC 8058 one-click unsubscribe**, true **Double Opt-In**, an Unsubscribe-locked CSV importer, and native **Resend / Postmark / Amazon SES** deliverability webhooks.
4. **Agent-native MCP + 4 Rich AI Marketing Copilot Cards.** 32 `marketing_automation.*` tools registered through `@open-mercato/ai-assistant` (optional) serve both the MCP server and in-app chat. Four rich UI cards (`CampaignPreviewCard`, `BroadcastPreviewCard`, `FormPreviewCard`, `SegmentPreviewCard`) render live previews and a **Human-in-the-Loop (HITL) diff** right inside chat — authoring tools create **drafts only**, and a person always reviews and enables.

### How it compares

| | **Open Mercato Marketing Automation v0.5.0** | Klaviyo · HubSpot · Customer.io · Brevo | Mautic |
| :--- | :--- | :--- | :--- |
| **Where it runs** | Native inside your self-hosted Open Mercato `v0.12+` app | Hosted SaaS platforms | Standalone open-source platform |
| **Live data (Zero-ETL)** | Direct access to **CRM + Sales + Catalog + WMS**: native Marketing tab on Person/Company/Deal, ABM Buying-Group, Sales-Reply Auto-Pause, catalog product cards & live WMS stock guardrails | Separate marketing database fed by integrations or ETL; rarely reads live warehouse stock at send time | Separate contact database synced via plugins or APIs |
| **Revenue attribution** | **True Net Paid** (refunds subtracted, cancelled excluded) with FX conversion, separated B2C Orders vs B2B Won Deals, First/Last/Linear models & A/B Winner by Revenue | Often defaults to gross placed order values without finance-grade refund/FX alignment | Limited native revenue attribution |
| **Cost model** | MIT license; zero per-contact SaaS tax (pay only for hosting + ESP/SMS) | Commercial SaaS plans tiered by contacts or send volume | Open source; separate infrastructure to host |
| **Deliverability & compliance** | Deliverability Health dashboard, native Resend / Postmark / Amazon SES webhooks, GDPR export/erasure, keyed blind index, RFC 8058, Double Opt-In, Unsubscribe-locked CSV import | Built-in deliverability tools vary by vendor and plan | Depends on external ESP setup |
| **Omnichannel & automation** | Visual Email Studio, 4-step A/B Broadcasts, Journey Canvas (17 steps incl. CRM actions, **SMS**, **HTTP/Webhook with SSRF guard**, if/else, wait-for-event), Forms Studio & hosted landing pages | Mature email + many suites also offer WhatsApp, Web Push or native mobile push | Email + SMS/push depending on plugins |
| **AI / MCP Copilot** | 32 MCP / assistant tools + **4 rich Copilot preview cards** with HITL diff & draft-only review | Vendor-specific AI assistants (usually not open MCP) | Limited native agent tooling |

**Honest scope note:** v0.5.0 covers **Email and SMS** (plus visual HTTP webhooks, CRM actions and internal notifications). It does **not** yet include WhatsApp, Web Push, mobile push, or storefront **Cart abandoned** triggers (which require storefront cart sessions). If those channels are a day-one requirement, a dedicated SaaS suite may still fit better today.

---

## What's new in v0.5.0

| Pillar | What you get in v0.5.0 |
| :--- | :--- |
| **Zero-ETL True Net Paid Revenue Attribution** | New **Overview → Revenue and ROI** dashboard calculating **True Net Paid** revenue (paid totals minus refunds, cancelled orders dropped) alongside optional **Gross Placed**, with multi-currency FX conversion and explicit missing-FX warnings. Choose **First-touch**, **Last-touch** or **Linear** attribution with configurable windows (Email click 7d, optional Email open 3d, SMS click 24h, Deal 60d, Form 30d). **B2C Orders** and **B2B Won Deals** stay separated so customers are never double-counted, with a drill-down **Touchpoints** drawer and **A/B Winner by Revenue** (`True Net Paid` + `RPR`, gated by a 10-attributed-order minimum). |
| **Commerce Intelligence & Live WMS Integration** | Subscribes directly to Open Mercato WMS events (`wms.inventory.adjusted`, `wms.inventory_balance.updated`, `wms.inventory.received`, `wms.inventory.released`) for **Back-in-Stock** and **Price-Drop 2.0** alerts (filter by `All` / `Back in stock` / `Price drop`, **Check availability now**, **Send batch now**, `Live stock` status). Every Email Studio **product card** supports **Live WMS Send-Time Stock Guardrails** (hide card, substitute fallback product, skip email, or show a configurable low-stock badge) with an in-editor **Simulate WMS stock** (`In stock` / `Low stock` / `Out of stock`) preview. Adds relative-rank **RFM presets** (`VIP`, `Loyal`, `Needs Attention`, `At-Risk`, `Hibernating`) that work even on small shops, plus **Replenishment** and **Post-purchase cross-sell** journey templates (12 total). |
| **4 Rich AI Marketing Copilot Cards** | Native `@open-mercato/ui/ai` preview cards rendered directly in assistant chat: **`CampaignPreviewCard`**, **`BroadcastPreviewCard`**, **`FormPreviewCard`** and **`SegmentPreviewCard`**. Each card shows a structured preview, an inline **HITL diff** (`Changes waiting for review`), a draft-only badge, and a one-click CTA to open and review in Studio. Backed by **32 `marketing_automation.*` AI / MCP tools** (+9 new in v0.5.0). |
| **ABM Buying-Group & Sales-Reply Auto-Pause** | CRM **Company** Marketing tab now includes a **Buying group (ABM)** panel showing active decision-makers, roles, scores, last activity and one-click **Add to journey**, plus a `marketing_automation.company.buying_group_active` trigger when multiple stakeholders engage within a window. **Sales-Reply Auto-Pause** listens to `communication_channels.message.received` (inbound replies) to automatically pause or exit active journeys for either **This person** or the **Company** (configurable pause length, default 14 days), surfacing a **Paused after reply** card with **View message** and **Resume journey** on the CRM Person card. |

Everything from **v0.3.0** and **v0.4.0** is included: **Visual Email Studio** (8 block types, Brand Kit, 6 starter templates, 5-language `localeOverrides`), **4-step Broadcasts Studio**, **Journey Canvas 2.0** (17 steps incl. `if_else`, `wait_for_event`, `create_deal`, `create_task`, `add_note`, `http_webhook` with SSRF guard, `send_sms` with GSM-7/UCS-2 counter), **Forms Studio & hosted landing pages (`/[orgSlug]/lp/[slug]`) with Double Opt-In**, **Static Lists & 4-step CSV import**, **Deliverability Health & Resend/Postmark/SES webhooks**, and **Active-Deal Smart Guard**.

---

## Screenshots

<p align="center">
  <strong>Zero-ETL True Net Paid Revenue Attribution (Overview → Revenue and ROI)</strong><br />
  <img src="./docs/screenshots/01-revenue-attribution-dashboard.png" alt="Overview Revenue and ROI dashboard showing First-touch, Last-touch and Linear attribution selector, Separated B2C Orders vs B2B Won Deals toggle, True Net Paid vs Gross Placed toggle, B2B Won Deals 96000.00 USD, Revenue trend chart and attribution table" width="100%" /><br />
  <em>Compare First-touch, Last-touch and Linear attribution across separated B2C Orders and B2B Won Deals in True Net Paid revenue, with explicit FX-rate safeguards.</em>
</p>

<table>
  <tr>
    <td width="50%">
      <strong>Live WMS Send-Time Stock Guardrails</strong><br />
      <img src="./docs/screenshots/06-email-studio-wms-guardrails.png" alt="Email Studio with Simulate WMS stock bar (In stock, Low stock, Out of stock) and Product card inspector showing Live WMS stock guardrail set to Hide this product card and Show a low-stock badge with threshold 5 and label Last items in stock" /><br />
      Configure send-time WMS stock guardrails on every product card — hide out-of-stock items, substitute fallbacks or display a low-stock badge — and simulate stock states right inside Email Studio.
    </td>
    <td width="50%">
      <strong>RFM Distribution &amp; One-Click Presets</strong><br />
      <img src="./docs/screenshots/07-segments-rfm-presets.png" alt="Audiences Segments screen showing RFM distribution cards (VIP, Loyal, Needs Attention, At-Risk, Hibernating), one-click RFM preset pills, Segments table and New segment editor" /><br />
      Instant RFM distribution cards and one-click presets (`VIP`, `Loyal`, `Needs Attention`, `At-Risk`, `Hibernating`) that work even on smaller customer bases.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>ABM Buying-Group on CRM Company</strong><br />
      <img src="./docs/screenshots/10-crm-company-abm-buying-group.png" alt="CRM Company card for Harborview Analytics showing Active Deals $210,000, LTV $96,000, native Marketing tab with 100/100 Gold engagement score, and Buying group (ABM) listing Karolina Krawczyk Decision maker Score 77 with Add to journey button" /><br />
      Track account-level engagement and active buying-group stakeholders right inside Open Mercato CRM Company cards, and enroll decision-makers in one click.
    </td>
    <td width="50%">
      <strong>Sales-Reply Auto-Pause on CRM Person</strong><br />
      <img src="./docs/screenshots/11-crm-person-sales-reply-pause.png" alt="CRM Person card for Karolina Krawczyk at Harborview Analytics with the native Marketing tab displaying a Paused after reply notice, campaign name, resume date, View message link and Resume journey button" /><br />
      When a prospect replies to sales, active marketing journeys pause automatically and surface the pause status, thread link and manual resume control on the Person card.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Attribution Windows &amp; Auto-Pause Settings</strong><br />
      <img src="./docs/screenshots/03-settings-attribution-and-autopause.png" alt="Marketing Settings screen showing Active-Deal Smart Guard, Revenue attribution model and windows (Email click 7d, Email open 3d, SMS click 24h, Deal 60d, Form 30d, True Net Paid), and Pause journeys when a customer replies to sales" /><br />
      Configure attribution models, channel lookback windows, Active-Deal Smart Guard and Sales-Reply Auto-Pause (person or company scope, pause or exit) in one place.
    </td>
    <td width="50%">
      <strong>Journey Canvas &amp; Send Rules</strong><br />
      <img src="./docs/screenshots/09-journey-canvas-v050.png" alt="Journey canvas for Welcome series showing Audience, Send email, Wait 2 days, Send email and Add tag steps alongside the right-hand panel for saved versions, per-customer preview and send rules" /><br />
      Build multi-step journeys with saved revision history, per-customer timeline previews, quiet hours, send-time optimization and cross-campaign frequency caps.
    </td>
  </tr>
</table>

---

## Requirements and scope

**Open Mercato `>= 0.12.0` (`v0.12+` only).** `v0.5.0` targets Open Mercato `0.12+` (`peerDependencies` require `>=0.12.0-0`). If you are on Open Mercato `0.11.x`, stay on `@piotrkarwatka/marketing-automation@0.3.0`. Node.js 24 or newer is required for development. See [COMPATIBILITY.md](./COMPATIBILITY.md) for details.

**Required Open Mercato modules:** `customers`, `business_rules`, `customer_accounts`.

| | Core (no optional modules) | Unlocked by `sales` | Unlocked by `catalog` | Unlocked by `wms` / `communication_channels` |
| :--- | :--- | :--- | :--- | :--- |
| Native CRM Marketing tab (Person, Company, Deal), ABM Buying-Group, Active-Deal Smart Guard, CRM steps & B2B templates | ✅ | | | |
| Forms Studio, hosted landing pages (`/[orgSlug]/lp/[slug]`), Double Opt-In, Static Lists & 4-step CSV import | ✅ | | | |
| Visual Email Studio, Brand Kit, Broadcasts, Deliverability Health & ESP webhooks, SMS & HTTP Webhook steps, 4 AI Copilot cards | ✅ | | | |
| **True Net Paid** B2C order attribution, A/B Winner by Revenue, RFM presets, win-back, replenishment, cross-sell & post-purchase flows | | ✅ | | |
| Product cards picked from catalog, Price-Drop watches, category targeting | | | ✅ | |
| **Live WMS Send-Time Stock Guardrails** & **Back-in-Stock** alerts (`wms`); **Sales-Reply Auto-Pause** (`communication_channels`) | | | | ✅ |

When optional modules are absent, the module degrades gracefully and **Overview** reports which capabilities are unavailable.

**Channels.** Customer-facing messages support **Email** (including NPS surveys) and **SMS** (`Send SMS` journey step). Journeys can also call external APIs via **HTTP / Webhook** (`http_webhook`), create CRM records (**Create deal**, **Create task**, **Add note**), notify colleagues (*Tell a colleague*) and send outbound signals (*Signal an outside system*).

**Current limits (v0.5.0):**
- No WhatsApp, Web Push or mobile push channel yet.
- The **Cart abandoned** trigger is listed but not available yet — it needs storefront cart sessions.
- Price-drop and back-in-stock watch subscriptions are created via API by your storefront, while alert checking and batch sending can be managed from the backoffice **Price watches** screen.

**Languages:** English, Polish, German, Spanish and Korean.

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

Set the required environment variables for signed tracking, Double Opt-In, NPS and unsubscribe links:

```bash
APP_URL=https://your-app.example.com
OM_MARKETING_TRACKING_SECRET=replace-with-a-long-random-secret   # e.g. output of: openssl rand -hex 32
```

Until both are set, marketing emails are refused rather than delivered without working unsubscribe links. `OM_MARKETING_TRACKING_SECRET_PREVIOUS` is optional and only needed while rotating the secret.

**Optional environment variables:**
- **ESP webhooks (Deliverability Health):** `OM_MARKETING_ESP_RESEND_SECRET`, `OM_MARKETING_ESP_POSTMARK_SECRET` (HMAC-SHA256 verification for Resend and Postmark; Amazon SES validates SNS subscription URLs).
- **SMS delivery (Twilio):** `OM_MARKETING_SMS_ACCOUNT_SID`, `OM_MARKETING_SMS_AUTH_TOKEN`, `OM_MARKETING_SMS_FROM`.
- **HTTP / Webhook step secrets:** `OM_MARKETING_WEBHOOK_SECRET_<NAME>` (for Bearer, API Key or Basic auth).

Finally open **Marketing → Overview** (`/backend/marketing/setup`) and work through the readiness checklist.

**Upgrading from v0.4.0:** ensure your host app is on **Open Mercato `>= 0.12.0`**, install `0.5.0`, and run `yarn generate && yarn db:migrate` to apply `Migration20261219120000_marketing_v050` (adds `marketing_rfm_snapshots`, `marketing_sales_reply_pauses` and WMS watch columns) and register the 4 AI Copilot cards and 9 new MCP tools.

---

## Your first campaign in 10 minutes

1. **Check readiness.** Open **Marketing → Overview** and verify the email channel, signing secret, public URL and periodic jobs.
2. **Configure attribution & guardrails.** Open **Settings**, confirm your attribution model (**Last-touch**, **True Net Paid**) and lookback windows, and enable **Active-Deal Smart Guard** and **Pause journeys when a customer replies to sales** if you run B2B sales.
3. **Connect Deliverability webhooks.** Under **Settings → Deliverability**, copy the webhook URL for Resend, Postmark or Amazon SES so hard bounces and spam complaints suppress automatically.
4. **Build an email with live WMS stock guardrails.** In **Content → Brand kit** set your brand styling, then create a broadcast or email template with a **product card** and turn on **Live WMS stock guardrail** (and test with **Simulate WMS stock**).
5. **Or ask the AI Copilot.** Open the in-app AI assistant (with `@open-mercato/ai-assistant` configured), ask it to draft a campaign, broadcast, form or RFM segment, inspect the rich preview card and HITL diff, then click **Open in Studio** to approve and enable.
6. **Measure True Net Paid ROI.** Open **Overview → Revenue and ROI** to track attributed B2C Orders and B2B Won Deals with refunds subtracted and cancelled orders excluded.

---

## Six things to launch in your first week

### 1. Finance-grade ROI tracking across B2C Orders & B2B Won Deals
- **Goal:** prove marketing's real paid revenue without spreadsheet reconciliations.
- **How:** configure your attribution windows in **Settings**, run broadcasts or journeys with **Auto-UTM**, and review **Overview → Revenue and ROI** in **True Net Paid** mode (with B2C Orders and B2B Won Deals separated).

### 2. Zero-out-of-stock promos with Live WMS Guardrails + Back-in-Stock alerts
- **Goal:** stop promoting sold-out SKUs and recapture demand the moment inventory arrives.
- **How:** enable **Live WMS stock guardrail** on Email Studio product cards (hide or substitute out-of-stock items; show a low-stock urgency badge below threshold 5) and activate a journey on `marketing_automation.product.back_in_stock`.

### 3. RFM VIP, At-Risk & Replenishment automations (with `sales`)
- **Goal:** drive repeat purchases and rescue slipping buyers automatically.
- **How:** open **Audiences → Segments**, save one-click **VIP** and **At-Risk** RFM presets, and enable the built-in **Replenishment** and **Post-purchase cross-sell** journey templates.

### 4. B2B ABM Buying-Group engagement with Sales-Reply Auto-Pause
- **Goal:** warm up multi-stakeholder accounts while immediately stepping aside the moment a prospect replies to sales.
- **How:** enable **Pause journeys when a customer replies to sales** in **Settings** (person or company scope), trigger follow-ups on `marketing_automation.company.buying_group_active`, and review buying-group members directly on CRM **Company** cards.

### 5. Hosted lead capture with true Double Opt-In + Welcome journey
- **Goal:** grow a verified list without third-party landing page tools.
- **How:** publish a **Hosted page** (`/[orgSlug]/lp/[slug]`) in **Acquisition and programs → Forms** with **Required GDPR consent** and **Require double opt-in**, linked to a static list and **Welcome a new customer**.

### 6. AI Copilot draft-and-review workflow
- **Goal:** go from idea to campaign, broadcast, form or segment draft in seconds without risking accidental sends.
- **How:** ask the AI assistant or an external MCP agent to draft assets; review the inline **Preview Card** + **HITL diff**, then approve and enable in Studio.

---

## Built-in templates

**Journey templates (12)** — created disabled, with starter copy meant to be adapted:

| Template | What it does |
| :--- | :--- |
| **Welcome a new customer** | A greeting when somebody registers, and a follow-up two days later. |
| **Win back a lapsed customer** | Reaches people who have bought before and not for three months, with recommendations. |
| **Ask for a review** | Asks a week after an order was delivered, once per order ever. |
| **Check satisfaction, and escalate** | Asks one question, then tells the customer's owner when the answer is poor. |
| **Remind when it is time to reorder** | Uses each customer's own purchase interval, so nothing needs configuring per product. |
| **Birthday greeting** | Sends on the day, once a year, matching the month and day only. |
| **A/B promotion test** | Announces a promotion, then tests two offers. |
| **Post-purchase follow-up** | Asks for a review, then an NPS score, then shares a referral code. |
| **Closed-lost win-back** | Writes again sixty days after a deal is lost, if none is open. |
| **Closed-won onboarding** | Welcomes a won deal and books a kickoff. Not held by a later open deal. |
| **Replenishment** *(new in v0.5.0)* | Reminds a customer when a repeat purchase is due, then follows up if they have not ordered. |
| **Post-purchase cross-sell** *(new in v0.5.0)* | Suggests related products five days after an order is confirmed. |

**Email starter templates (6)** (in **Content → Email templates**): Welcome, Product promo, Post-purchase NPS, Win back, Minimal letter, Newsletter digest.

---

## Consent, GDPR and deliverability

- **Three consent states:** *Subscribed*, *No decision recorded* and *Unsubscribed / suppression* on **Audiences → Consent and suppression**, plus Email and SMS consent badges on CRM cards.
- **Strict opt-in by default:** new installations only email contacts with a recorded subscription unless you explicitly change the policy.
- **True Double Opt-In:** Forms Studio supports email confirmation (`pending_doi` → SHA-256 hashed token → `marketing_automation.doi.confirmed`).
- **CSV import compliance lock:** 4-step CSV import never overwrites `Unsubscribed` to `Subscribed` and requires a consent source for `Subscribed` imports.
- **Deliverability Health & ESP webhooks:** monitor Bounce rate, Spam complaint rate (Gmail/Yahoo 0.1% warning / 0.3% critical), Active suppressions and Delivered 30d; ingest hard bounces and complaints automatically from **Resend**, **Postmark** and **Amazon SES**.
- **One-click unsubscribe & preference portal:** RFC 8058 one-click headers plus a self-service customer portal (`/[orgSlug]/portal/marketing-preferences`).
- **Send rules & deliverability guard:** Email and SMS quiet hours, fixed send hour, send-time optimization, cross-campaign frequency cap, and automatic campaign pause when send failures spike.
- **GDPR & encryption:** native Open Mercato privacy handler (export, anonymize, hard delete), encrypted free-text fields, and keyed HMAC blind index (`marketing_email_index`).

---

## Troubleshooting

| Symptom | Likely cause | What to do |
| :--- | :--- | :--- |
| Revenue and ROI shows an amber missing-exchange-rate banner | Orders or deals exist in a currency with no FX rate to the base currency | Add the missing exchange rates in Open Mercato before using converted totals as finance numbers. |
| Broadcast A/B **Apply winner** button is disabled | Leading variant has fewer than 10 attributed orders (`Sample too small`) | Wait for at least 10 attributed orders on the leading variant before promoting a winner by revenue. |
| Product watches show `Live stock: Unknown` | `wms` module is not installed or no inventory balance exists for that SKU | Install/configure `wms` and click **Check availability now** on **Price watches**. |
| Sales-Reply Auto-Pause did not pause a journey | Feature is off in **Settings** or `communication_channels` is not emitting inbound messages | Enable **Pause journeys when a customer replies to sales** in **Settings** and verify inbound channel sync. |
| AI assistant drawer says "Configure an AI provider to use assistants" | `OM_AI_PROVIDER` / provider API key is not configured in `.env` | Configure your AI provider credentials in Open Mercato and restart the app. |
| Module fails to load or CRM Marketing tab is missing | Host app is on Open Mercato `< 0.12.0` or `yarn generate` was not run | Upgrade Open Mercato to `>= 0.12.0` and run `yarn generate && yarn db:migrate`. |
| Messages are refused; tracking, DOI or unsubscribe links fail | `APP_URL` and/or `OM_MARKETING_TRACKING_SECRET` not set | Set both in the environment and restart the app. |
| HTTP / Webhook step is skipped with "webhook url blocked" | **SSRF guard** blocked `localhost`, a private IP or a cloud metadata host | Point the step at a public HTTP(S) endpoint. |

---

## For developers

<details>
<summary><strong>Architecture, module inventory, local development and publishing</strong></summary>

<br />

### Module inventory (PR #10, commit `fba825d`)

| Surface | Count / scope |
| :--- | :--- |
| **Compatibility** | Open Mercato `>= 0.12.0-0` (`v0.12+` only) · Node.js `>= 24` — see [COMPATIBILITY.md](./COMPATIBILITY.md) |
| **Database entities** | 37 MikroORM entities across 13 PostgreSQL migrations (v0.5.0 adds `Migration20261219120000_marketing_v050`: `marketing_rfm_snapshots`, `marketing_sales_reply_pauses`, and WMS watch columns on `marketing_product_watches`) |
| **API** | 87 route files exposing 123 HTTP method handlers, adding revenue attribution (`/api/marketing_automation/analytics/revenue`), RFM (`/api/marketing_automation/rfm`), back-in-stock watches, ABM buying-group and sales-reply pause endpoints |
| **UI screens & widgets** | 31 backoffice screens under `/backend/marketing/*` behind 6 sidebar entries (Overview, Campaigns, Audiences, Content, Acquisition and programs, Settings) + 2 frontend screens (`/[orgSlug]/portal/marketing-preferences`, `/[orgSlug]/lp/[slug]`) + 1 dashboard widget + CRM injection tab on `customers.person`, `customers.company` and `customers.deal` |
| **AI Copilot UI cards** | 4 `@open-mercato/ui/ai` preview cards (`components/ai/preview-cards.client.tsx`): `CampaignPreviewCard`, `BroadcastPreviewCard`, `FormPreviewCard`, `SegmentPreviewCard` with shared `HitlDiff` |
| **Email document** | `EmailDocumentV1` (`version: 1`, `editorMode: blocks \| html`, `defaultLocale`, `localeOverrides`) with 8 block types (`heading`, `text`, `image`, `button`, `product_card` with `stockGuardrail`, `divider`, `social`, `footer`) |
| **Email starter templates** | 6 (`welcome`, `product_promo`, `post_purchase_nps`, `win_back`, `minimal_letter`, `newsletter_digest`) |
| **Journey step types** | 17: `send_email`, `send_sms`, `wait`, `wait_for_event`, `if_else`, `split`, `http_webhook`, `create_deal`, `create_task`, `add_note`, `add_points`, `add_tag`, `assign_owner`, `notify`, `nps_survey`, `issue_referral_code`, `send_signal` |
| **Journey templates** | 12 (`welcome`, `win_back`, `review_request`, `nps_follow_up`, `reorder`, `birthday`, `ab_promo`, `post_purchase`, `closed_lost_winback`, `closed_won_onboarding`, `replenishment`, `cross_sell`) |
| **Event subscribers (v0.5.0 additions)** | `wms.inventory.adjusted`, `wms.inventory_balance.updated`, `wms.inventory.received`, `wms.inventory.released`, `communication_channels.message.received`, `marketing_automation.product.back_in_stock`, `marketing_automation.rfm.segment_changed`, `marketing_automation.company.buying_group_active` |
| **AI / MCP tools** | 32 tools (all prefixed `marketing_automation.`), registered for both the MCP server and in-app chat: `describe_building_blocks`, `list_campaigns`, `get_campaign`, `estimate_audience`, `create_campaign`, `save_campaign_graph`, `compile_email_document`, `get_brand_kit`, `upsert_brand_kit`, `create_broadcast`, `update_broadcast`, `create_email_template`, `update_email_template`, `create_form_draft`, `update_form_draft`, `list_forms`, `create_static_list`, `list_static_lists`, `preview_csv_import`, `get_crm_engagement`, `get_smart_guard_settings`, `get_deliverability_health`, `list_suppressions`, `configure_stock_guardrails`, `create_segment_draft`, `get_ab_revenue_comparison`, `get_attribution_details`, `get_company_buying_group`, `get_revenue_attribution`, `get_sales_reply_pause_settings`, `list_product_watches`, `list_rfm_segments` |
| **Environment variables** | Required for sending: `OM_MARKETING_TRACKING_SECRET`, `APP_URL` (or `NEXT_PUBLIC_APP_URL`). Optional: `OM_MARKETING_TRACKING_SECRET_PREVIOUS`, `OM_MARKETING_ESP_RESEND_SECRET`, `OM_MARKETING_ESP_POSTMARK_SECRET`, `OM_MARKETING_SMS_ACCOUNT_SID`, `OM_MARKETING_SMS_AUTH_TOKEN`, `OM_MARKETING_SMS_FROM`, `OM_MARKETING_WEBHOOK_SECRET_<NAME>` |
| **Internationalization** | 5 locale bundles: `en`, `pl`, `de`, `es`, `ko` (1,825 keys each) |
| **Package contents** | npm `files` contains `src`, `dist`, `types`, `build.cjs`, `README.md` and `LICENSE`; `docs/` is excluded from the npm tarball |

### Local development

```bash
npm ci
npm run typecheck
npm run build
npm test   # Jest unit suite + dist contract tests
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

`.github/workflows/publish.yml` publishes with npm Trusted Publishing (OIDC). Publish by bumping `package.json` and pushing a matching tag (e.g. `v0.5.0`).

</details>

---

## Credits and license

Originally designed and built for Open Mercato by **Michał Per** (`@michalper`) with contributions from the Open Mercato community, extracted and maintained as an independent Open Mercato marketplace module.

Released under the [MIT License](./LICENSE).
