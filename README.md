<div align="center">

# Marketing Automation for Open Mercato

**v0.4.0 — Growth, Deep CRM & Omnichannel**

**Capture leads on hosted pages with Double Opt-In, design block-based emails, protect active CRM deals with Smart Guard, monitor deliverability across Resend, Postmark and Amazon SES, and automate journeys with Email, SMS, CRM actions and HTTP webhooks — all inside your Open Mercato backoffice.**

[![CI](https://github.com/pkarw/marketing-automation/actions/workflows/ci.yml/badge.svg)](https://github.com/pkarw/marketing-automation/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Open Mercato](https://img.shields.io/badge/Open%20Mercato-%3E%3D0.12.0%20(v0.12%2B%20only)-0f172a.svg)](#requirements-and-scope)
[![Locales](https://img.shields.io/badge/locales-en%20%7C%20pl%20%7C%20de%20%7C%20es%20%7C%20ko-6366f1.svg)](#for-developers)

[Watch the demo](#watch-the-demo) · [Why Open Mercato Marketing Automation?](#why-open-mercato-marketing-automation) · [What's new in v0.4.0](#whats-new-in-v040) · [Screenshots](#screenshots) · [Requirements](#requirements-and-scope) · [Install](#installation) · [First campaign in 10 minutes](#your-first-campaign-in-10-minutes) · [Use cases](#six-things-to-launch-in-your-first-week) · [Templates](#built-in-templates) · [Consent, GDPR & Deliverability](#consent-gdpr-and-deliverability) · [Troubleshooting](#troubleshooting) · [For developers](#for-developers)

</div>

## Watch the demo

<div align="center">

<a href="./docs/videos/marketing-automation-v0.4.0-demo.mp4"><img src="./docs/videos/v0.4.0-thumbnail.png" alt="Marketing Automation v0.4.0 — Growth, Deep CRM & Omnichannel: native CRM Marketing tab, Active-Deal Smart Guard, Forms Studio with Double Opt-In, Deliverability Health, visual HTTP webhooks and SMS journeys. Click to watch the demo." width="100%" /></a>

**[▶ Watch the v0.4.0 product demo](./docs/videos/marketing-automation-v0.4.0-demo.mp4)**

Prefer a quick look? [Watch the 20s silent overview loop](./docs/videos/marketing-automation-v0.4.0-hero-loop.mp4).

</div>

---

## Why Open Mercato Marketing Automation?

Most marketing tools sit outside your store and CRM, forcing you to sync contacts through brittle webhooks and pay more every time your list grows. **Open Mercato Marketing Automation runs natively inside your Open Mercato instance**, directly on your live CRM, Sales, Catalog and consent data.

**Four real advantages in v0.4.0:**

1. **Zero-ETL native inside Open Mercato (CRM + Sales + Catalog).** Campaigns, broadcasts, segments and static lists run directly on Open Mercato customers, deals, consent records and — when installed — `sales` orders/RFM and `catalog` products (including **product cards** dropped straight into Email Studio). Every CRM **Person**, **Company** and **Deal** card gets a native **Marketing** tab with engagement score, consent badges, send timeline and one-click enrollment, while **Active-Deal Smart Guard** keeps promotional blasts from interrupting open sales negotiations.
2. **Zero per-contact SaaS tax.** Open source (MIT) and self-hosted inside your Open Mercato app. Growing your audience from 2,000 to 200,000 contacts does not move you into a pricier contact tier — you pay only for your own hosting and email/SMS delivery.
3. **Privacy, GDPR and deliverability in its DNA.** Registered with Open Mercato's privacy framework for **export and erasure** (anonymize or hard delete); encrypted free-text fields for survey comments, inbound hook payloads and inbound request bodies; a module-local keyed HMAC **blind index** (`marketing_email_index`) that resolves contacts without storing plain addresses in the index; **strict opt-in** by default; **RFC 8058 one-click unsubscribe**; **true Double Opt-In** on lead forms; a CSV import hard block that **never overwrites `Unsubscribed` to `Subscribed`**; and native bounce/complaint suppression webhooks for **Resend, Postmark and Amazon SES**.
4. **Agent-native & MCP, with a human in control.** 23 `marketing_automation.*` tools are registered through Open Mercato's AI tool registry (`@open-mercato/ai-assistant`, optional), serving both the MCP server for external AI agents and the in-app AI chat. Authoring tools create or update **drafts only** — they cannot publish, schedule or send. A person inspects **Show differences (Diff)**, approves or discards, and decides when anything goes live.

### How it compares

| | **Open Mercato Marketing Automation v0.4.0** | Klaviyo · HubSpot · Customer.io · Brevo | Mautic |
| :--- | :--- | :--- | :--- |
| **Where it runs** | Native inside your self-hosted Open Mercato `v0.12+` app | Hosted SaaS platforms | Standalone open-source platform (self-hosted or vendor-hosted) |
| **CRM, Sales & Catalog data** | Direct live access (zero-ETL): native Marketing tab on Person, Company & Deal, Active-Deal Smart Guard, catalog product cards, orders & RFM | Separate marketing database synced via integrations, connectors or ETL | Separate contact database synced via plugins or APIs |
| **Cost model** | MIT license; no per-contact pricing from the module (pay only for hosting + ESP/SMS) | Commercial SaaS plans typically tiered by contacts or volume | Open source; separate infrastructure to host and maintain |
| **Lead capture & lists** | Split-view Forms Studio (inline, hosted `/[orgSlug]/lp/[slug]`, popup), true Double Opt-In, Static Lists & 4-step CSV import with Unsubscribe lock | Mature form and list ecosystems | Built-in forms, landing pages and segments |
| **Deliverability & compliance** | Deliverability Health dashboard, native Resend / Postmark / Amazon SES webhooks, GDPR export/erasure, keyed blind index, RFC 8058 | Built-in deliverability tools vary by vendor/tier | Depends on external ESP setup and plugins |
| **Omnichannel & automation** | Visual Email Studio, 4-step A/B Broadcasts, Journey Canvas (17 steps incl. CRM actions, **SMS**, **HTTP/Webhook with SSRF guard**, if/else, wait-for-event) | Mature email + many suites also include WhatsApp, Web Push or native mobile push | Email + SMS/push depending on plugins |
| **AI / MCP agents** | 23 MCP / assistant tools with draft-only diff & human review | Vendor-specific AI assistants (usually not open MCP) | Limited native agent tooling |

**Honest scope note:** v0.4.0 covers **Email and SMS** (plus visual HTTP webhooks, CRM actions and internal notifications). It does **not** yet include WhatsApp, Web Push, storefront abandoned-cart triggers, or WMS back-in-stock alerts. If those channels are a day-one requirement, a dedicated SaaS suite may still be a better fit today.

---

## What's new in v0.4.0

| Pillar | What you get in v0.4.0 |
| :--- | :--- |
| **Deep CRM Symbiosis** | Native **Marketing** tab injected directly onto Open Mercato **Person**, **Company** and **Deal** cards — showing engagement score & tier, Email/SMS consent badges, open-deal status, send timeline and **Add to journey** / **Add to static list** actions. |
| **Active-Deal Smart Guard** | Tenant-wide default (`pauseOnOpenDeal`) plus per-broadcast and per-campaign override (**Skip recipients with an open deal** in pre-flight review, with a live count of affected contacts) so promotional blasts never collide with active sales deals. |
| **CRM Journey Steps & Templates** | Three new CRM steps — **Create deal** (with `skipIfOpenDeal` and `linkCompany`), **Create task** (with due-date offset and owner) and **Add note** — plus two new B2B templates: **Closed-lost win-back** and **Closed-won onboarding** (10 journey templates total). |
| **Forms Studio & True Double Opt-In** | Split-view studio with live preview for **Inline embed**, **Hosted page** (`/[orgSlug]/lp/[slug]`) and **Popup / Slide-in** forms. Captures UTM parameters, creates CRM contacts, adds to static lists, enforces required GDPR consent, and supports true **Double Opt-In** (pending state, hashed confirmation token, confirmation email and confirmation endpoint). |
| **Static Lists & 4-Step CSV Import** | Create reusable static lists under **Audiences → Static lists** and import contacts in 4 steps: **File → Mapping → Consent → Import**. Deduplicates by email hash, requires a consent source for subscribed imports, and enforces a hard compliance rule: **import never changes `Unsubscribed` to `Subscribed`**. |
| **Deliverability Health & ESP Webhooks** | New **Settings → Deliverability** dashboard tracking **Bounce rate**, **Spam complaint rate** (with Gmail/Yahoo 0.1% / 0.3% threshold guidance), **Active suppressions** (with **Lift suppression**) and **Delivered 30d**, plus copyable native webhooks for **Resend**, **Postmark** and **Amazon SES** with signature/SNS verification. |
| **Visual HTTP / Webhook Journey Step** | Call any external API from a journey (`GET`, `POST`, `PUT`, `PATCH`) with `None`, `Bearer`, `API Key` or `Basic` auth (env-backed secrets), custom headers, variable-interpolated JSON fields, configurable timeout (1–30 s) and retries (0–5), **Test webhook**, and a built-in **SSRF guard** blocking `localhost`, private IPv4/IPv6 ranges and cloud metadata endpoints. |
| **Omnichannel SMS & `/channels`** | New **Send SMS** journey step and **Settings → Channels (SMS)** screen with provider setup (**Twilio**, **Vonage**, **Custom**; live delivery via Twilio env credentials), **Sender ID**, **Quiet hours**, live **GSM-7 / UCS-2** character & segment counter, one-click **Convert to GSM-7** transliteration, and **Test send**. |
| **Expanded AI / MCP Tooling** | 10 new tools (23 total) covering forms drafts, static lists, CSV import previews, CRM engagement, Smart Guard settings, deliverability health and suppressions — still strictly draft-only for authoring. |

Everything from **v0.3.0** is included: the **Visual Email Studio** (8 block types, catalog product cards, Brand Kit with colour picker swatches & contrast checks, 6 starter templates, 5-language `localeOverrides`), **4-step Broadcasts Studio** (A/B subject tests, recipient timezones, Auto-UTM, duplicate, pre-flight review), **Journey Canvas 2.0** (`if_else`, `wait_for_event`, exit criteria, re-entry, Undo/Redo) and `marketing_email_index`.

---

## Screenshots

<table>
  <tr>
    <td width="50%">
      <strong>Native Marketing tab on CRM Person</strong><br />
      <img src="./docs/screenshots/01-crm-person-marketing-tab.png" alt="Open Mercato CRM Person card for Anna Kowalska with the native Marketing tab showing Engagement score 100/100 Gold, Email subscribed and SMS No decision badges, Add to journey and Add to static list buttons, and recent email history" /><br />
      See engagement score, Email/SMS consent and send timeline directly on any CRM Person card — and enroll contacts into a journey or static list in one click.
    </td>
    <td width="50%">
      <strong>Deal Marketing tab &amp; Active-Deal Smart Guard</strong><br />
      <img src="./docs/screenshots/02-crm-deal-marketing-tab.png" alt="Open Mercato CRM Deal card for Redwood Residences Solar Rollout with the Marketing tab active, displaying the amber Smart Guard banner, Open deal badge, engagement score and quick actions" /><br />
      Sales reps see marketing engagement right on the Deal card, backed by Active-Deal Smart Guard to protect open opportunities from promotional blasts.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Static Lists &amp; 4-Step CSV Import</strong><br />
      <img src="./docs/screenshots/04-static-lists-and-csv-wizard.png" alt="Audiences Static lists screen showing the 4-step CSV import wizard (File, Mapping, Consent, Import) and the amber warning banner stating Import never changes Unsubscribed to Subscribed" /><br />
      Build static lists and import CSVs in four guided steps with an enforced compliance lock that never flips Unsubscribed contacts back to Subscribed.
    </td>
    <td width="50%">
      <strong>Forms Studio &amp; Double Opt-In</strong><br />
      <img src="./docs/screenshots/05-forms-studio-split-view.png" alt="Split-view Forms Studio with title, slug, Inline embed / Hosted page / Popup mode selector, SEO fields, GDPR consent checkbox, Require double opt-in toggle enabled, and live form preview" /><br />
      Configure inline embeds, hosted landing pages (`/[orgSlug]/lp/[slug]`) or popups with required GDPR consent and true Double Opt-In in a live split-view studio.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Deliverability Health &amp; ESP Webhooks</strong><br />
      <img src="./docs/screenshots/07-deliverability-health.png" alt="Settings Deliverability dashboard showing Bounce rate 0.06%, Spam complaint rate 0.03%, Active suppressions, Lift suppression controls, Recent ESP events, and copyable webhook endpoints for Resend, Postmark and Amazon SES" /><br />
      Monitor bounce and complaint rates, manage suppressions, and connect Resend, Postmark or Amazon SES webhooks in one place.
    </td>
    <td width="50%">
      <strong>Visual HTTP / Webhook Journey Step</strong><br />
      <img src="./docs/screenshots/08-journey-webhook-step.png" alt="Journey canvas with an HTTP request step selected, showing URL, Authentication options (None, Bearer, API Key, Basic), Headers, Body fields with variable interpolation and Test webhook" /><br />
      Trigger external APIs from any journey with auth, variable-interpolated JSON payloads, Test webhook and built-in SSRF protection.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Omnichannel SMS Journey Step</strong><br />
      <img src="./docs/screenshots/09-journey-sms-step.png" alt="Journey canvas with a Send SMS step selected, showing message editor with variable picker, live ucs-2 73/67 2 segments counter, Convert to GSM-7 button and dark mobile bubble preview" /><br />
      Add SMS steps to journeys with live UCS-2 / GSM-7 segment counting, one-click GSM-7 transliteration and mobile bubble preview.
    </td>
    <td width="50%">
      <strong>SMS Channel Settings &amp; Playground</strong><br />
      <img src="./docs/screenshots/09b-channels-sms-playground.png" alt="Settings Channels (SMS) screen showing Twilio, Vonage and Custom provider options, Sender ID, Quiet hours 21:00 to 08:00, live gsm-7 59/160 1 segment counter, Convert to GSM-7 and Test send" /><br />
      Configure your SMS provider, Sender ID and quiet hours, check segment counts and send a test SMS before going live.
    </td>
  </tr>
</table>

---

## Requirements and scope

**Open Mercato `>= 0.12.0` (`v0.12+` only).** `v0.4.0` targets Open Mercato `0.12+` (`peerDependencies` require `>=0.12.0-0`) for CRM tab injection, hosted landing pages and privacy/config APIs. If you are on Open Mercato `0.11.x`, stay on `@piotrkarwatka/marketing-automation@0.3.0`. Node.js 24 or newer is required for development. See [COMPATIBILITY.md](./COMPATIBILITY.md) for details.

**Required Open Mercato modules:** `customers`, `business_rules`, `customer_accounts`.

| | Works without optional modules | Unlocked by `sales` | Unlocked by `catalog` |
| :--- | :--- | :--- | :--- |
| Native CRM Marketing tab (Person, Company, Deal), Active-Deal Smart Guard, CRM journey steps & B2B templates | ✅ | | |
| Forms Studio, hosted landing pages (`/[orgSlug]/lp/[slug]`), Double Opt-In, Static Lists & CSV import | ✅ | | |
| Visual Email Studio, Brand Kit, Broadcasts, Deliverability Health & ESP webhooks, SMS & HTTP Webhook steps | ✅ | | |
| Order and payment triggers, win-back, reorder reminders, post-purchase and review flows | | ✅ | |
| Revenue attribution, RFM and customer value, referral conversion tracking | | ✅ | |
| Product cards picked from the catalog, price-drop watches, targeting by product category | | | ✅ |

When `sales` or `catalog` is missing, the module keeps working and the **Overview** screen lists which capabilities are unavailable.

**Channels.** Customer-facing messages support **Email** (including NPS survey emails) and **SMS** (via `Send SMS` journey steps). Journeys can also call external systems via **HTTP / Webhook** (`http_webhook`), create CRM records (**Create deal**, **Create task**, **Add note**), notify colleagues inside Open Mercato (*Tell a colleague*) and send outbound signals (*Signal an outside system*).

**Current limits (v0.4.0):**
- No WhatsApp, Web Push or mobile push channel yet.
- The **Cart abandoned** trigger is listed but not available yet — it needs storefront cart sessions.
- Price watches are created through the API by your storefront, not from the backoffice screen.
- No `wms` inventory / back-in-stock integration yet.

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

Set the required environment variables used for signed tracking, Double Opt-In, NPS and unsubscribe links:

```bash
APP_URL=https://your-app.example.com
OM_MARKETING_TRACKING_SECRET=replace-with-a-long-random-secret   # e.g. output of: openssl rand -hex 32
```

Until both are set, marketing emails are refused rather than delivered without working unsubscribe links. `OM_MARKETING_TRACKING_SECRET_PREVIOUS` is optional and only needed while rotating the secret.

**Optional v0.4.0 environment variables:**
- **ESP webhooks (Deliverability Health):** `OM_MARKETING_ESP_RESEND_SECRET`, `OM_MARKETING_ESP_POSTMARK_SECRET` (HMAC-SHA256 verification for Resend and Postmark; Amazon SES validates SNS subscription URLs).
- **SMS delivery (Twilio):** `OM_MARKETING_SMS_ACCOUNT_SID`, `OM_MARKETING_SMS_AUTH_TOKEN`, `OM_MARKETING_SMS_FROM`.
- **HTTP / Webhook step secrets:** `OM_MARKETING_WEBHOOK_SECRET_<NAME>` (referenced by secret name in Bearer, API Key or Basic auth).

Finally open **Marketing → Overview** (`/backend/marketing/setup`) and work through the readiness checklist.

**Upgrading from v0.3.0:** make sure your host app is on **Open Mercato `>= 0.12.0`**, install `0.4.0`, and run `yarn generate && yarn db:migrate` to apply the three new migrations (`marketing_static_lists`, `marketing_forms`, `marketing_deliverability`) and register the CRM injection widgets and new AI tools.

---

## Your first campaign in 10 minutes

1. **Check readiness.** Open **Marketing → Overview** and verify the email channel, signing secret, public URL and periodic jobs.
2. **Connect Deliverability webhooks.** Go to **Settings → Deliverability**, copy the webhook URL for Resend, Postmark or Amazon SES, and point your ESP at it so hard bounces and spam complaints are suppressed automatically.
3. **Set up your Brand Kit.** Go to **Content → Brand kit**, upload your logo, set your colours and verify WCAG contrast.
4. **Launch a Lead Capture form.** Go to **Acquisition and programs → Forms**, create a hosted landing page (`/[orgSlug]/lp/[slug]`), turn on **Required GDPR consent** and **Require double opt-in**, and publish.
5. **Or send your first Broadcast.** Open **Campaigns → Broadcasts → + New broadcast**, pick a segment or static list, design your email in Email Studio (with optional A/B subject test and Auto-UTM), check **Skip recipients with an open deal** if you run B2B sales, and send or schedule.
6. **Measure inside CRM & Campaigns.** Open any contact or deal in Open Mercato CRM and click the **Marketing** tab to see their engagement score, consent state and message timeline.

---

## Six things to launch in your first week

### 1. Hosted lead magnet with Double Opt-In + Welcome journey
- **Goal:** grow a clean, high-intent email list without third-party landing page tools.
- **How:** build a **Hosted page** form under **Acquisition and programs → Forms**, turn on **Require double opt-in**, assign a static list, and trigger a **Welcome a new customer** journey with **If / else** branching and order-based exit criteria.

### 2. B2B Closed-lost win-back & Closed-won onboarding
- **Goal:** re-engage lost deals automatically without stepping on active sales conversations, and onboard new customers consistently.
- **How:** start from the built-in **Closed-lost win-back** (writes 60 days after a deal is lost if no deal is open) and **Closed-won onboarding** templates, and enable **Active-Deal Smart Guard** on promotional broadcasts.

### 3. Product launch broadcast with A/B subject test + SMS flash follow-up
- **Goal:** maximize launch-day revenue while keeping SMS costs predictable.
- **How:** send an Email Studio broadcast with a **product card** from your catalog and an A/B subject test, or build a journey with a **Send SMS** step using the **Convert to GSM-7** helper and quiet hours.

### 4. Safe migration from another ESP via 4-step CSV import
- **Goal:** bring existing lists into Open Mercato without accidentally re-subscribing opted-out contacts.
- **How:** import your suppression list first, then use **Audiences → Static lists → Import into this list** (**File → Mapping → Consent → Import**). The importer enforces that `Unsubscribed` contacts are never flipped to `Subscribed`.

### 5. Automated CRM handoff + external Slack/ERP webhook
- **Goal:** alert sales and external tools the moment a high-intent lead hits a score threshold or submits a form.
- **How:** combine **Create deal**, **Create task**, **Add note** and **HTTP request** (`http_webhook` with Bearer/API Key auth and SSRF guard) inside one journey.

### 6. Post-purchase review, NPS & win-back (with `sales`)
- **Goal:** turn first-time buyers into repeat customers and advocates.
- **How:** enable **Post-purchase follow-up** (review → NPS → referral code) and **Win back a lapsed customer**.

---

## Built-in templates

**Journey templates (10)** — created disabled, with starter copy meant to be adapted:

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
| **Closed-lost win-back** *(new in v0.4.0)* | Writes again sixty days after a deal is lost, if none is open. |
| **Closed-won onboarding** *(new in v0.4.0)* | Welcomes a won deal and books a kickoff. Not held by a later open deal. |

**Email starter templates (6)** (in **Content → Email templates**): Welcome, Product promo, Post-purchase NPS, Win back, Minimal letter, Newsletter digest.

---

## Consent, GDPR and deliverability

- **Three consent states:** *Subscribed*, *No decision recorded* and *Unsubscribed / suppression* on **Audiences → Consent and suppression**, plus Email and SMS consent badges directly on CRM cards.
- **Strict opt-in by default:** a new installation only emails people with a recorded subscription unless you explicitly allow sending to people with no recorded decision.
- **True Double Opt-In:** Forms Studio can require email confirmation (`pending_doi` → signed SHA-256 token → `marketing_automation.doi.confirmed`) before marking a subscriber as confirmed.
- **CSV import compliance lock:** importing into a static list never overwrites `Unsubscribed` to `Subscribed`, and requires a documented consent source when importing as `Subscribed`.
- **Deliverability Health & ESP webhooks:** monitor bounce rate, spam complaint rate (Gmail/Yahoo 0.1% warning / 0.3% critical), active suppressions and 30-day deliveries; ingest hard bounces and complaints automatically from **Resend**, **Postmark** and **Amazon SES**.
- **One-click unsubscribe & preference portal:** RFC 8058 one-click headers plus a self-service customer portal (`/[orgSlug]/portal/marketing-preferences`).
- **Send rules & deliverability guard:** quiet hours (for both Email and SMS), fixed send hour, send-time optimization, cross-campaign frequency cap, and automatic campaign pause when send failures spike.
- **GDPR & encryption:** native Open Mercato privacy handler supporting export and erasure (anonymize or hard delete), encrypted free-text fields, and keyed HMAC blind index (`marketing_email_index`).

---

## Troubleshooting

| Symptom | Likely cause | What to do |
| :--- | :--- | :--- |
| Module fails to load or CRM Marketing tab is missing | Host app is on Open Mercato `< 0.12.0` or `yarn generate` was not run | Upgrade Open Mercato to `>= 0.12.0` and run `yarn generate && yarn db:migrate`. |
| Messages are refused; tracking, DOI or unsubscribe links fail | `APP_URL` and/or `OM_MARKETING_TRACKING_SECRET` not set | Set both in the environment and restart the app. |
| Broadcast skips contacts unexpectedly | **Active-Deal Smart Guard** is enabled (tenant default or broadcast checkbox) | Review open deals on those contacts, or uncheck **Skip recipients with an open deal** for service messages. |
| ESP webhooks return `401` | Missing or mismatched `OM_MARKETING_ESP_RESEND_SECRET` / `OM_MARKETING_ESP_POSTMARK_SECRET` | Set the provider secret in the environment and verify the webhook header matches. |
| HTTP / Webhook step is skipped with "webhook url blocked" | **SSRF guard** blocked `localhost`, a private IP or a cloud metadata host | Point the step at a public HTTP(S) endpoint. |
| SMS channel shows "Not connected" or test send runs in dry-run mode | `OM_MARKETING_SMS_ACCOUNT_SID`, `OM_MARKETING_SMS_AUTH_TOKEN` or `OM_MARKETING_SMS_FROM` not set | Add your Twilio credentials to the environment and restart. |
| CSV import refuses `Subscribed` mode | Consent source field is empty | Provide a consent source (for example, `trade-show-2026`) or import as `Pending`. |
| An AI-created form, broadcast or campaign is not live | AI and MCP tools only create drafts | Open the draft, review **Show differences (Diff)**, approve it, then publish or schedule yourself. |

---

## For developers

<details>
<summary><strong>Architecture, module inventory, local development and publishing</strong></summary>

<br />

### Module inventory (PR #8, commit `9469209`)

| Surface | Count / scope |
| :--- | :--- |
| **Compatibility** | Open Mercato `>= 0.12.0-0` (`v0.12+` only) · Node.js `>= 24` — see [COMPATIBILITY.md](./COMPATIBILITY.md) |
| **Database entities** | 35 MikroORM entities across 12 PostgreSQL migrations (v0.4.0 adds `marketing_static_lists`, `marketing_forms` and `marketing_deliverability`) |
| **API** | 80 route files exposing 116 HTTP method handlers, including forms & public DOI endpoints, static lists & 4-step CSV import, deliverability health, ESP webhooks (`/api/marketing_automation/webhooks/esp/{resend,postmark,ses}`), and SMS channels |
| **UI screens & widgets** | 30 backoffice screens under `/backend/marketing/*` behind 6 sidebar entries (Overview, Campaigns, Audiences, Content, Acquisition and programs, Settings) + 2 frontend screens (`/[orgSlug]/portal/marketing-preferences`, `/[orgSlug]/lp/[slug]`) + 1 dashboard overview widget + CRM injection tab on `customers.person`, `customers.company` and `customers.deal` |
| **Email document** | `EmailDocumentV1` (`version: 1`, `editorMode: blocks \| html`, `defaultLocale`, `localeOverrides`) with 8 block types: `heading`, `text`, `image`, `button`, `product_card`, `divider`, `social`, `footer` |
| **Email starter templates** | 6 (`welcome`, `product_promo`, `post_purchase_nps`, `win_back`, `minimal_letter`, `newsletter_digest`) |
| **Journey step types** | 17: `send_email`, `send_sms`, `wait`, `wait_for_event`, `if_else`, `split`, `http_webhook`, `create_deal`, `create_task`, `add_note`, `add_points`, `add_tag`, `assign_owner`, `notify`, `nps_survey`, `issue_referral_code`, `send_signal` |
| **Journey templates** | 10 (`welcome`, `win_back`, `review_request`, `nps_follow_up`, `reorder`, `birthday`, `ab_promo`, `post_purchase`, `closed_lost_winback`, `closed_won_onboarding`) |
| **Journey exit criteria** | Fields `since.orders.count`, `since.orders.totalGross`, `since.days` |
| **Sweep sources** | `customers`, `fulfilled_orders`, `expiring_quotes`, `birthdays`, `reorder_due` |
| **AI / MCP tools** | 23 tools (all prefixed `marketing_automation.`), registered for both the MCP server and in-app chat: `describe_building_blocks`, `list_campaigns`, `get_campaign`, `estimate_audience`, `create_campaign`, `save_campaign_graph`, `compile_email_document`, `get_brand_kit`, `upsert_brand_kit`, `create_broadcast`, `update_broadcast`, `create_email_template`, `update_email_template`, `create_form_draft`, `update_form_draft`, `list_forms`, `create_static_list`, `list_static_lists`, `preview_csv_import`, `get_crm_engagement`, `get_smart_guard_settings`, `get_deliverability_health`, `list_suppressions` |
| **Environment variables** | Required for sending: `OM_MARKETING_TRACKING_SECRET`, `APP_URL` (or `NEXT_PUBLIC_APP_URL`). Optional: `OM_MARKETING_TRACKING_SECRET_PREVIOUS`, `OM_MARKETING_ESP_RESEND_SECRET`, `OM_MARKETING_ESP_POSTMARK_SECRET`, `OM_MARKETING_SMS_ACCOUNT_SID`, `OM_MARKETING_SMS_AUTH_TOKEN`, `OM_MARKETING_SMS_FROM`, `OM_MARKETING_WEBHOOK_SECRET_<NAME>` |
| **Internationalization** | 5 locale bundles: `en`, `pl`, `de`, `es`, `ko` (1,690 keys each) |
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

`.github/workflows/publish.yml` publishes with npm Trusted Publishing (OIDC). Publish by bumping `package.json` and pushing a matching tag (e.g. `v0.4.0`).

</details>

---

## Credits and license

Originally designed and built for Open Mercato by **Michał Per** (`@michalper`) with contributions from the Open Mercato community, extracted and maintained as an independent Open Mercato marketplace module.

Released under the [MIT License](./LICENSE).
