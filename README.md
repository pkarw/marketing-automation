<div align="center">

# Marketing Automation for Open Mercato

**v0.7.0 — Enterprise Analytics, Holdout Lift, Governance & Multi-Brand**

**Prove true incremental revenue lift with deterministic Global Holdout Groups, forecast retention and churn directly from live ERP orders with Apple MPP-filtered 7×24 Send-Time Optimization, govern every launch with maker-checker Approval Workflows and 16 Pre-Flight Guardrails, and isolate multi-store Brand Kits, senders and Customer Portal consents — all natively inside Open Mercato `v0.12+`.**

[![CI](https://github.com/pkarw/marketing-automation/actions/workflows/ci.yml/badge.svg)](https://github.com/pkarw/marketing-automation/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Open Mercato](https://img.shields.io/badge/Open%20Mercato-%3E%3D0.12.0%20(v0.12%2B%20only)-0f172a.svg)](#requirements-and-scope)
[![Locales](https://img.shields.io/badge/locales-en%20%7C%20pl%20%7C%20de%20%7C%20es%20%7C%20ko-6366f1.svg)](#for-developers)

[Live Landing Page](https://pkarw.github.io/marketing-automation/) · [Product Demo](#product-demo) · [Why Open Mercato Marketing Automation?](#why-open-mercato-marketing-automation-vs-klaviyo-hubspot-customerio-brevo--mautic) · [What's new in v0.7.0](#whats-new-in-v070) · [Screenshots](#screenshots) · [Requirements](#requirements-and-scope) · [Install](#installation) · [First campaign in 10 minutes](#your-first-campaign-in-10-minutes) · [Templates](#built-in-templates) · [Consent, GDPR & Deliverability](#consent-gdpr-and-deliverability) · [Troubleshooting](#troubleshooting) · [For developers](#for-developers)

</div>

## Product Demo

<div align="center">

<a href="./docs/videos/marketing-automation-v0.7.0-demo.mp4"><img src="./docs/videos/v0.7.0-thumbnail.png" alt="Marketing Automation v0.7.0 — Enterprise Analytics, Holdout Lift & Governance: Global Holdout Testing, ERP Retention Cohorts, Explainable STO with Apple MPP filter, Approval Workflows and Multi-Brand isolation. Click to watch the demo." width="100%" /></a>

**[▶ Watch the v0.7.0 product demo](./docs/videos/marketing-automation-v0.7.0-demo.mp4)** (MP4, 52 seconds, 3.3 MB)

Prefer a quick look? [Watch the 13.5s silent overview loop](./docs/videos/marketing-automation-v0.7.0-hero-loop.mp4) (MP4, 935 KB) · [Live landing page](https://pkarw.github.io/marketing-automation/) ([source](./docs/landing/index.html))

</div>

---

## Why Open Mercato Marketing Automation vs Klaviyo, HubSpot, Customer.io, Brevo & Mautic

External marketing clouds sit outside your ERP, warehouse, CRM and customer portal — forcing you to maintain brittle contact syncs, trust self-attributed gross revenue claims, pay extra for multi-brand workspaces or approval governance, and absorb steep per-contact pricing tiers as your audience scales. **Open Mercato Marketing Automation runs natively inside your Open Mercato `v0.12+` instance**, directly on your live **CRM, Sales, Catalog, WMS and Customer Portal** data.

**What sets v0.7.0 apart:**

1. **Zero-ETL across CRM + Sales + Catalog + WMS + Customer Portal.** No third-party connectors, webhook bridges or duplicated contact tables. Campaigns, broadcasts, cohorts, predictive scores and holdout experiments query live customers, deals, orders, returns, warranty claims, catalog items and warehouse stock — while native widgets inject directly into CRM **Person / Company / Deal** tabs and the **Customer Portal** (`portal:home:before`, `portal:dashboard:before`, `portal:profile:after`).
2. **True Incremental Lift & ERP-Grade Attribution (no inflated SaaS math).** Measure **True Net Paid** revenue (net of refunds, cancellations and multi-currency FX) for both B2C orders and B2B won deals, track **1:1 Coupon ROI** (AOV with vs. without code), and prove causality with deterministic **Global Holdout Groups** using **Welch's t-test** and **two-proportion z-test** (95% confidence intervals and p-values).
3. **Explainable ERP Retention, Predictive LTV/Churn & Privacy-First STO.** Compute 30d/60d/90d/180d retention cohorts, churn risk, LTV tiers and next-order windows straight from live order history with plain-English `Why?` explanations — plus a **7×24 Explainable Send-Time Optimization** heatmap that filters **Apple Mail Privacy Protection (MPP)** prefetch opens (`< 2s` after delivery) without storing IP addresses or User-Agents.
4. **Enterprise Governance & Multi-Brand Isolation Included.** Ship safely with opt-in **Enterprise Review** maker-checker approvals, revision diffs, **16 automated Pre-Flight Guardrails** (9 blockers, 7 warnings), **Service Guard**, **Active-Deal Smart Guard**, **Live WMS Stock Guardrails**, and **Multi-Store / Multi-Brand** channel-to-Brand-Kit mapping with per-brand Customer Portal consents.
5. **Zero per-contact SaaS tax.** Open source (MIT) and self-hosted inside your Open Mercato app — scaling from 5,000 to 250,000+ contacts never bumps you into a $1,500–$3,000+/month SaaS tier. You pay only for hosting and email/SMS transport.
6. **Agent-Native with Human-in-the-Loop (47 MCP Tools + 6 Copilot Cards).** Built on `@open-mercato/ai-assistant` with **47 `marketing_automation.*` tools** and **6 rich Copilot UI cards** (Campaign, Broadcast, Form, Segment, Holdout Lift and Approval Review) enforcing a draft-only workflow: AI proposes drafts, runs pre-flight checks and submits for review; humans approve and publish.

| Capability | Open Mercato Marketing Automation (`v0.7.0`) | Klaviyo / HubSpot / Customer.io / Brevo | Mautic (self-hosted) |
| :--- | :--- | :--- | :--- |
| **ERP / CRM / WMS / Portal data** | **Zero-ETL native** on live Open Mercato tables + native CRM tabs & Customer Portal widgets | External ETL / webhooks / duplicated contact & order syncs | External sync plugins; separate database |
| **Revenue & incrementality** | **True Net Paid** (B2C + B2B + FX) + **1:1 Coupon ROI** + **Global Holdout Groups** (Welch's t-test / z-test) | Often gross revenue or view-through attribution; holdout lift gated to top enterprise tiers | Basic conversion tracking; no native ERP holdout lift |
| **Cohorts, Predictive & STO** | **ERP Retention Cohorts** (30/60/90/180d), explainable **LTV/Churn**, **7×24 STO** with **Apple MPP filter** (no IP/UA stored) | Predictive analytics & STO usually locked behind higher-tier plans; opaque black-box scores | No built-in ERP cohort matrix or predictive LTV/churn |
| **Enterprise governance** | **Maker-checker Approval Workflows**, revision diff, **16 Pre-Flight Guardrails**, **Service Guard**, **Active-Deal Guard**, **Live WMS Guardrails** | Approval workflows & sandbox governance restricted to Enterprise plans; no live WMS or CRM return/warranty guards | Limited approval workflows; no native ERP/WMS guards |
| **Multi-brand & Portal consents** | **Multi-Store / Multi-Brand** channel mapping + **per-brand Customer Portal consents** & **30-day Snooze** | Separate workspaces or paid business-unit add-ons; hosted external preference pages | Separate instances or manual custom fields |
| **Privacy & GDPR** | Native Open Mercato GDPR export/anonymize/delete, encrypted PII, HMAC blind index, strict opt-in, DOI, RFC 8058 | SaaS-hosted PII outside your ERP; per-vendor DPA | Self-hosted, separate from ERP GDPR workflows |
| **Channels** | **Email**, **SMS**, **Customer Portal In-App Banners**, **HTTP/Webhook** (SSRF-guarded) & **Internal Staff Push** | Email + SMS + many suites also offer WhatsApp or external customer Web/Mobile Push | Email + SMS/push depending on plugins |
| **Cost model** | **MIT license; zero per-contact SaaS tax** | Commercial SaaS plans tiered by contacts or volume | Open source; separate infrastructure to host |
| **AI / MCP Copilot** | **47 MCP / assistant tools** + **6 rich Copilot cards** with HITL diff & draft-only review | Vendor-specific AI assistants (usually not open MCP) | Limited native agent tooling |

**Honest scope note:** `v0.7.0` covers **Email, SMS, and Customer Portal In-App Messaging** for customers, plus **Internal Staff Push** (`notify_staff_push`) for sales/ops teams. It does **not** yet include WhatsApp or external customer-facing Web Push / mobile push.

---

## What's new in v0.7.0

| Pillar | What you get in v0.7.0 |
| :--- | :--- |
| **1. Global Holdout Groups & True Incremental Lift** | Create org-wide or campaign-scoped holdout experiments (`5%–20%`, default `10%`) under **Overview → Experiments and holdout**. Contacts are bucketed deterministically via FNV-1a across 10,000 slots (`tenantId:holdoutId:subjectId`) so treated and holdout populations remain consistent across sends. Transactional, Double Opt-In and service messages are never held out. Computes **B2C orders** and **B2B won deals** incremental lift with **Welch's t-test** (revenue per contact) and **two-proportion z-test** (95% confidence intervals, p-values, and honest `Collecting data` state when sample sizes are small), plus explicit disclosure of excluded guest checkout and unassigned-channel orders. |
| **2. ERP Retention Cohorts, Predictive LTV / Churn & Explainable STO (7×24)** | Under **Overview → Cohorts and prediction**, analyze **30d / 60d / 90d / 180d** retention rate and net revenue cohorts grouped by **Acquisition month**, **Source**, **Campaign**, or **Sales channel** (incomplete windows show dashed `in progress` badges instead of misleading `0%`). Inspect explainable **Churn Risk** (`high`, `medium`, `low`), **Projected 12-month LTV** tiers (`vip`, `high`, `medium`, `low`), and **Expected orders in 14 days** with plain-English `Why?` reasons, one-click **Create high-churn segment** / **Create replenishment segment** / **Win-back draft** actions, and predictive segment fields (`predictive.churnRisk`, `predictive.ltvTier`, `predictive.nextOrderDays`). Use the **7×24 Explainable Send-Time Optimization (STO)** heatmap with built-in **Apple Mail Privacy Protection (MPP)** filtering (`< 2s` immediate prefetch opens excluded without storing IPs or User-Agents; clicks are never filtered). |
| **3. Enterprise Campaign Approval Workflows & Pre-Flight Guardrails** | Enable **Enterprise Review** mode under **Settings** (Light mode remains default) to enforce maker-checker governance (`draft` → `in_review` → `changes_requested` / `approved` → `published`) with a self-approval guard (`submittedBy !== reviewerId`), full-screen revision diffs, reviewer comments, and automatic approval invalidation on post-approval edits. Runs **16 automated Pre-Flight Guardrails** on submit and publish: **9 blockers** (missing unsubscribe link, missing sender, missing form consent field, unresolved variables, empty CTA links, missing image alt text, brand mismatch, zero WMS stock, missing default locale) and **7 warnings** requiring explicit reviewer acknowledgement (low contrast, missing preheader, low stock, Active-Deal Guard off, Service Guard off, active Global Holdout, missing translations). |
| **4. Multi-Store / Multi-Brand Workspace Isolation** | Map each Open Mercato **Sales Channel** to its own **Brand Kit** and **Sender Profile** under **Settings → Brands & channels** (`/backend/marketing/brands`). Filter **Overview**, **Revenue and ROI**, **Experiments and holdout**, and **Cohorts and prediction** by brand or view **All brands** rolled up. In the **Customer Portal** (`portal:profile:after`), shoppers see granular **Brand consents** with per-brand toggles and a one-click **Unsubscribe from all brands** control while order confirmations, invoices and returns remain unaffected. |

Plus **10 new AI / MCP tools** in `enterprise-pack.ts` (**47 total**), **2 new AI Copilot cards** (`HoldoutLiftCard`, `ApprovalReviewCard` — **6 total**), and **4 new RBAC ACL flags** (`analytics.view`, `holdout.manage`, `campaigns.approve`, `brands.manage` — **10 total**).

---

## Screenshots

<table>
  <tr>
    <td width="50%">
      <strong>Global Holdout Groups &amp; Incremental Lift</strong><br />
      <img src="./docs/screenshots/v0.7.0/01-experiments-holdout-dashboard.png" alt="Experiments and holdout dashboard showing Q4 2026 Global Promotional Holdout (10%), Net lift for B2C orders and B2B deals, Statistical reliability indicator, Revenue per 1,000 contacts chart comparing Holdout vs Treated, and excluded guest/unassigned order disclosure" /><br />
      Measure true incremental revenue per 1,000 contacts across <strong>B2C orders</strong> and <strong>B2B won deals</strong> with deterministic holdout bucketing, Welch's t-test reliability, and transparent exclusion counts.
    </td>
    <td width="50%">
      <strong>ERP Retention Cohorts (30d / 60d / 90d / 180d)</strong><br />
      <img src="./docs/screenshots/v0.7.0/03-predictive-cohorts-sto.png" alt="Cohorts and prediction screen showing Retention cohorts grouped by Acquisition month with 30d, 60d, 90d and 180d retention percentages, Retention % and Net revenue toggle, and dashed in-progress cells for incomplete windows" /><br />
      Track real ERP repeat-purchase retention and net revenue by acquisition month, source, campaign, or channel — with incomplete windows clearly marked <code>in progress</code>.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Explainable Predictive LTV &amp; Churn</strong><br />
      <img src="./docs/screenshots/v0.7.0/04-predictive-ltv-churn.png" alt="LTV and churn tab showing High churn risk 39, Projected 12-month LTV 22.7K, Expected orders in 14 days 44, tier distribution chart (vip, high, medium, low), one-click Create high-churn and Create replenishment segment buttons, and At-risk contacts table with Why explanations and Win-back draft actions" /><br />
      Turn live order cadence into explainable churn risk, 12-month LTV tiers, one-click predictive segments, and instant <strong>Win-back draft</strong> launches.
    </td>
    <td width="50%">
      <strong>Explainable 7×24 STO Heatmap &amp; Apple MPP Filter</strong><br />
      <img src="./docs/screenshots/v0.7.0/04b-predictive-sto-heatmap.png" alt="Explainable send time tab showing recommended send time 15:00 UTC from 567 clicks and 1,715 genuine opens with Apple Mail Privacy Protection opens filtered count and a 7x24 Monday-Sunday hourly engagement heatmap" /><br />
      Identify peak engagement hours from genuine human opens and clicks while automatically filtering immediate <strong>Apple MPP</strong> prefetch opens without storing IPs or User-Agents.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Enterprise Approval Reviewer Panel &amp; Pre-Flight Guardrails</strong><br />
      <img src="./docs/screenshots/v0.7.0/06-approval-reviewer-panel.png" alt="Approval reviewer panel showing campaign revision in review, Full-screen diff button, Pre-flight guardrails amber warnings (Preheader is missing, active global holdout notice), I acknowledge the warnings checkbox, Comment box, Approve revision and Request changes actions" /><br />
      Enforce maker-checker review with full-screen revision diffs, automated <strong>Pre-Flight Guardrails</strong>, explicit warning acknowledgement, and reviewer audit comments.
    </td>
    <td width="50%">
      <strong>Multi-Store / Multi-Brand Channel Mapping</strong><br />
      <img src="./docs/screenshots/v0.7.0/09b-brands-configure-dialog.png" alt="Configure Field Sales dialog over the Brand and channel mapping table, binding a Brand kit and Sender profile to a specific sales channel" /><br />
      Bind every Open Mercato <strong>Sales Channel</strong> to its own <strong>Brand Kit</strong> and <strong>Sender Profile</strong> so each storefront stays visually and legally isolated.
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <strong>Customer Portal Per-Brand Consents &amp; 30-Day Snooze</strong><br />
      <img src="./docs/screenshots/v0.7.0/12-portal-per-brand-consents.png" alt="Customer Portal Communication preferences and consent widget showing Marketing email, SMS and Customer portal notifications toggles, locale selector, Snooze for 30 days button, per-brand consent toggles for Field Sales, Mercato Fashion Online and Online Store, and Unsubscribe from all brands button" /><br />
      Give shoppers channel-level toggles, <strong>30-day Snooze</strong>, and granular <strong>per-brand consent controls</strong> (plus one-click <em>Unsubscribe from all brands</em>) right inside the Open Mercato Customer Portal.
    </td>
  </tr>
</table>

---

## Requirements and scope

**Open Mercato `>= 0.12.0` (`v0.12+` only).** `v0.7.0` targets Open Mercato `0.12+` (`peerDependencies` require `>=0.12.0-0`). If you are on Open Mercato `0.11.x`, stay on `@piotrkarwatka/marketing-automation@0.3.0`. Node.js 24 or newer is required for development. See [COMPATIBILITY.md](./COMPATIBILITY.md) for details.

**Required Open Mercato modules:** `customers`, `business_rules`, `customer_accounts`.

| | Core (no optional modules) | Unlocked by `sales` / `promotions` | Unlocked by `catalog` / `wms` | Unlocked by `cart` / `checkout` / `communication_channels` |
| :--- | :--- | :--- | :--- | :--- |
| **Global Holdout Groups** (B2B deals lift), **Enterprise Approval Workflows & 16 Pre-Flight Guardrails**, **Multi-Brand mapping**, **Explainable 7×24 STO (Apple MPP filter)**, native CRM Marketing tab, Customer Portal banners & per-brand consents / 30-day Snooze, Internal Staff Push | ✅ | | | |
| Email Studio 2.0 (10 blocks, conditional visibility, Media Library Picker), Brand Kit, Broadcasts, Forms Studio & Double Opt-In, Static Lists & CSV import, Deliverability Health, SMS & HTTP Webhook steps, **47 AI/MCP tools + 6 Copilot cards** | ✅ | | | |
| **True Net Paid** B2C order attribution, **B2C Holdout Lift**, **ERP Retention Cohorts**, **Predictive LTV / Churn**, **1:1 Dynamic Coupons & Coupon ROI**, **Service Guard** (returns & warranty claims), RFM presets, replenishment & cross-sell | | ✅ | | |
| Product cards from catalog, Price-Drop watches, **Live WMS Stock Guardrails** & **Back-in-Stock** alerts | | | ✅ | |
| **Abandoned Cart Recovery**, **Failed Checkout Recovery**, **B2B Cart Approval Nudge** (`cart`/`checkout`); **Sales-Reply Auto-Pause** (`communication_channels`) | | | | ✅ |

When optional modules are absent, the module degrades gracefully and **Overview** reports which capabilities are unavailable.

**Channels.** Customer-facing channels support **Email** (including NPS surveys), **SMS** (`send_sms`), and **Customer Portal In-App Banners** (`send_portal_message`). Internal & system actions include **Internal Staff Push** (`notify_staff_push` with throttling), **HTTP / Webhook** (`http_webhook` with SSRF guard), CRM actions (**Create deal**, **Create task**, **Add note**), in-app colleague notifications (*Tell a colleague*) and outbound signals (*Signal an outside system*).

**Current limits (v0.7.0):**
- No WhatsApp channel yet.
- No external customer-facing Web Push or mobile push yet (`notify_staff_push` is strictly for internal staff alerts).
- Price-drop and back-in-stock watch subscriptions are created via API by your storefront, while alert checking and batch sending are managed from the backoffice **Price watches** screen.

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

**Upgrading from v0.6.0:** ensure your host app is on **Open Mercato `>= 0.12.0`**, install `0.7.0`, and run `yarn generate && yarn db:migrate` to apply `Migration20261219200000_marketing_v070` (adds `marketing_holdout_groups`, `marketing_holdout_assignments`, `marketing_campaign_approvals`, `marketing_approval_comments`, `marketing_predictive_daily_snapshots` and brand-isolation / per-brand consent columns on existing tables) and register the 10 new `enterprise-pack` MCP tools, 2 new AI Copilot cards, and 4 new RBAC ACL flags.

---

## Your first campaign in 10 minutes

1. **Check readiness & map brands.** Open **Marketing → Overview** to verify your email channel, signing secret, public URL and periodic jobs, then bind your **Sales Channels** to Brand Kits and Sender Profiles under **Settings → Brands & channels**.
2. **Configure Smart Guards & Governance.** Under **Settings → Customer protection (Smart Guards)**, enable **Service Guard** (open returns/warranty claims), **Active-Deal Smart Guard**, and **Sales-Reply Auto-Pause**; optionally turn on **Enterprise Review** mode for maker-checker approvals.
3. **Launch a Global Holdout baseline.** Open **Overview → Experiments and holdout** and create a 10% Global Promotional Holdout so every campaign automatically measures true incremental B2C/B2B revenue lift.
4. **Start from a template or predictive segment.** Open **Overview → Cohorts and prediction → LTV and churn** to generate a one-click high-churn or replenishment segment, or go to **Campaigns → Start from a template…** and pick **Abandoned Cart Recovery**.
5. **Polish in Email Studio 2.0 & pass Pre-Flight.** Add **Cart summary** (with Live WMS Stock Guardrails) and **Coupon code** blocks, run **Pre-Flight Guardrails**, and submit for reviewer sign-off if Enterprise Review is enabled.
6. **Track Incremental Lift, Coupon ROI & STO.** Publish the campaign and monitor **Overview → Experiments and holdout**, **Revenue and ROI**, and **Cohorts and prediction** for net incremental lift, redemption ROI, and Apple MPP-filtered send-time engagement.

---

## Built-in templates

**Journey templates (18)** — created disabled, with starter copy meant to be adapted:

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
| **Replenishment** | Reminds a customer when a repeat purchase is due, then follows up if they have not ordered. |
| **Post-purchase cross-sell** | Suggests related products five days after an order is confirmed. |
| **Abandoned Cart Recovery** | Reminds a shopper about an open cart, then offers a 1:1 promotion code (requires `cart`). |
| **Failed Checkout Recovery** | Waits for a retry, then offers a calm payment reminder (requires `checkout`). |
| **B2B Cart Approval Nudge** | Reminds a buyer that a cart is waiting for approval (requires `cart`). |
| **Post-Delivery Review & Care** | Asks for a review after delivery unless a service case is open (requires shipping carriers). |
| **Expiring Quote Reminder** | Reminds a B2B buyer before an open quote expires. |
| **Credit Limit Alert** | Notifies the account and internal team when a customer's credit limit is exceeded. |

**Email starter templates (6)** (in **Content → Email templates**): Welcome, Product promo, Post-purchase NPS, Win back, Minimal letter, Newsletter digest.

---

## Consent, GDPR and deliverability

- **Per-brand & per-channel Customer Portal preferences:** *Subscribed*, *No decision recorded* and *Unsubscribed / suppression* on **Audiences → Consent and suppression**, plus Email, SMS, Customer Portal and **per-brand** toggles with **30-day Snooze** and one-click **Unsubscribe from all brands** (`portal:profile:after`) and consent audit trail.
- **Strict opt-in by default:** new installations only email contacts with a recorded subscription unless you explicitly change the policy.
- **True Double Opt-In & CSV import lock:** Forms Studio supports email confirmation (`pending_doi` → SHA-256 token → `marketing_automation.doi.confirmed`), and 4-step CSV import never overwrites `Unsubscribed` to `Subscribed`.
- **Service Guard, Smart Guards & Holdouts:** promotional sends pause automatically during open returns/warranty claims (**Service Guard**), open sales deals (**Active-Deal Smart Guard**), inbound sales replies (**Sales-Reply Auto-Pause**), or active **Global Holdouts**; transactional, DOI and service messages are never held.
- **Deliverability Health & ESP webhooks:** monitor Bounce rate, Spam complaint rate (Gmail/Yahoo 0.1% / 0.3% guidance), Active suppressions and Delivered 30d; ingest hard bounces and complaints automatically from **Resend**, **Postmark** and **Amazon SES**.
- **Privacy-first analytics, GDPR & encryption:** Apple MPP open filtering uses delivery-to-open latency (`< 2s`) without storing IP addresses or User-Agents; RFC 8058 one-click unsubscribe headers; native Open Mercato GDPR export, anonymization and hard delete; encrypted free-text fields; and keyed HMAC blind index (`marketing_email_index`).

---

## Troubleshooting

| Symptom | Likely cause | What to do |
| :--- | :--- | :--- |
| Campaign **Publish** button is blocked in Enterprise Review mode | Current revision has not been approved, or was edited after approval (editing resets status to `draft`) | Run **Pre-Flight Guardrails**, resolve all blockers, and submit the latest revision for another teammate (`campaigns.approve`) to sign off. |
| Experiments and holdout shows `Collecting data` | Treated or holdout sample size is still below the threshold for Welch's t-test / z-test significance | Let the experiment accumulate more conversions; avoid shrinking the holdout below `5%` on small audiences. |
| Contact did not receive a promotional email and `/explain` shows `holdout` | Contact was deterministically assigned to the active Global Holdout group | Expected experiment behavior — transactional, DOI and service emails still deliver normally. |
| Contact did not receive a promotional email and CRM card shows amber `Service Guard active` | Customer has an open return (`sales_returns`) or warranty claim (`warranty_claims`) | Expected protection — close the service case or adjust **Settings → Customer protection (Smart Guards)**; inspect details on `/explain`. |
| Customer Portal banner or per-brand consents widget is missing | Host app is on Open Mercato `< 0.12.0` or `yarn generate` was not run after upgrading | Upgrade Open Mercato to `>= 0.12.0` and run `yarn generate && yarn db:migrate`. |
| `Notify staff push` step is skipped with `skipped: throttled` | Per-recipient throttle window was reached in `marketing_staff_push_throttles` | Expected anti-spam guard — widen or adjust the step's **Throttle window** if needed. |
| Revenue and ROI shows an amber missing-exchange-rate banner | Orders or deals exist in a currency with no FX rate to the base currency | Add the missing exchange rates in Open Mercato before treating converted totals as finance numbers. |
| Messages are refused; tracking, DOI or unsubscribe links fail | `APP_URL` and/or `OM_MARKETING_TRACKING_SECRET` not set | Set both in the environment and restart the app. |
| HTTP / Webhook step is skipped with `webhook url blocked` | **SSRF guard** blocked `localhost`, a private IP or a cloud metadata host | Point the step at a public HTTP(S) endpoint. |

---

## For developers

<details>
<summary><strong>Architecture, module inventory, local development and publishing</strong></summary>

### Module inventory (`v0.7.0`)

| Area | Details |
| :--- | :--- |
| **Module ID** | `marketing_automation` (`formatVersion: 1`) |
| **Open Mercato target** | `>= 0.12.0` (`v0.12+` only; Node.js `>= 24`) |
| **Database** | 45 MikroORM entities across 15 PostgreSQL migrations — `Migration20261219200000_marketing_v070` adds `marketing_holdout_groups`, `marketing_holdout_assignments`, `marketing_campaign_approvals`, `marketing_approval_comments`, `marketing_predictive_daily_snapshots` and alters `marketing_campaigns`, `marketing_forms`, `marketing_brand_kits`, `marketing_consents`, `marketing_contact_preferences` |
| **API** | 107 route files (146 HTTP handlers: 65 GET, 54 POST, 15 PUT, 9 DELETE, 3 PATCH) covering campaigns, broadcasts, journeys, Email Studio, Media Library, 1:1 coupons, Portal messages & per-brand preferences, Forms & DOI, Static Lists & CSV import, Deliverability & ESP webhooks, Revenue & Coupon ROI, Holdout experiments, Retention cohorts, Predictive LTV/churn & STO, Approval workflows & Pre-Flight Guardrails, Brand/channel mapping, and CRM engagement |
| **Backoffice UI** | 36 backoffice screens (adding `/marketing/experiments`, `/marketing/analytics/predictive`, `/marketing/approvals`, `/marketing/approvals/[id]`, `/marketing/brands`), 1 dashboard widget, 3 injection widgets across 6 spots (`detail:customers.person:tabs`, `detail:customers.company:tabs`, `detail:customers.deal:tabs`, `portal:home:before`, `portal:dashboard:before`, `portal:profile:after`), and 2 storefront/portal pages (`/[orgSlug]/lp/[slug]`, `/[orgSlug]/portal/marketing-preferences`) |
| **RBAC ACL flags** | 10 features: `campaigns.view`, `campaigns.manage`, `campaigns.publish`, `test_dispatch`, `consent.manage`, `runs.view`, plus 4 new in `v0.7.0`: `analytics.view`, `holdout.manage`, `campaigns.approve`, `brands.manage` |
| **Email Studio blocks** | 10 (`heading`, `text`, `image`, `button`, `product_card`, `coupon_code`, `cart_summary`, `divider`, `social`, `footer`) with conditional visibility & Media Library Picker |
| **Email starter templates** | 6 (`welcome`, `product_promo`, `post_purchase_nps`, `win_back`, `minimal_letter`, `newsletter_digest`) |
| **Journey step types** | 20: `send_email`, `send_sms`, `send_portal_message`, `issue_promotion_code`, `notify_staff_push`, `wait`, `wait_for_event`, `if_else`, `split`, `http_webhook`, `create_deal`, `create_task`, `add_note`, `add_points`, `add_tag`, `assign_owner`, `notify`, `nps_survey`, `issue_referral_code`, `send_signal` |
| **Journey templates** | 18 (`welcome`, `win_back`, `review_request`, `nps_follow_up`, `reorder`, `birthday`, `ab_promo`, `post_purchase`, `closed_lost_winback`, `closed_won_onboarding`, `replenishment`, `cross_sell`, `abandoned_cart`, `failed_checkout`, `b2b_cart_approval`, `post_delivery_review`, `expiring_quote`, `credit_limit_alert`) |
| **AI / MCP tools & Copilot cards** | **47 tools** (all prefixed `marketing_automation.`) + **6 rich UI cards** via `@open-mercato/ui/ai` (`CampaignPreviewCard`, `BroadcastPreviewCard`, `FormPreviewCard`, `SegmentPreviewCard`, `HoldoutLiftCard`, `ApprovalReviewCard`) — `v0.7.0` adds 10 tools in `enterprise-pack.ts`: `create_holdout_draft`, `get_holdout_lift`, `get_cohort_retention`, `get_predictive_summary`, `create_predictive_segment`, `get_sto_explanation`, `run_preflight_guardrails`, `submit_for_review`, `get_approval_status`, `list_brands` |
| **Environment variables** | Required for sending: `OM_MARKETING_TRACKING_SECRET`, `APP_URL` (or `NEXT_PUBLIC_APP_URL`). Optional: `OM_MARKETING_TRACKING_SECRET_PREVIOUS`, `OM_MARKETING_ESP_RESEND_SECRET`, `OM_MARKETING_ESP_POSTMARK_SECRET`, `OM_MARKETING_SMS_ACCOUNT_SID`, `OM_MARKETING_SMS_AUTH_TOKEN`, `OM_MARKETING_SMS_FROM`, `OM_MARKETING_WEBHOOK_SECRET_<NAME>` |
| **Internationalization** | 5 locale bundles: `en`, `pl`, `de`, `es`, `ko` (2,203 keys each) |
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

`.github/workflows/publish.yml` publishes with npm Trusted Publishing (OIDC). Publish by bumping `package.json` and pushing a matching tag (e.g. `v0.7.0`).

</details>

---

## Credits and license

Originally designed and built for Open Mercato by **Michał Per** (`@michalper`) with contributions from the Open Mercato community, extracted and maintained as an independent Open Mercato marketplace module.

Released under the [MIT License](./LICENSE).
