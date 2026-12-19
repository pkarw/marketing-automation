<div align="center">

# Marketing Automation for Open Mercato

**v0.6.0 — Full-Lifecycle Commerce, Native 1:1 Coupons & Customer Portal Messaging**

**Recover abandoned carts and failed checkouts with native 1:1 dynamic coupons, build conditional emails with live WMS stock guardrails and a visual Media Library, reach shoppers directly inside the Open Mercato Customer Portal with 30-day Snooze, and protect customer trust with Service Guard and internal staff push alerts — all inside your Open Mercato `v0.12+` backoffice.**

[![CI](https://github.com/pkarw/marketing-automation/actions/workflows/ci.yml/badge.svg)](https://github.com/pkarw/marketing-automation/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Open Mercato](https://img.shields.io/badge/Open%20Mercato-%3E%3D0.12.0%20(v0.12%2B%20only)-0f172a.svg)](#requirements-and-scope)
[![Locales](https://img.shields.io/badge/locales-en%20%7C%20pl%20%7C%20de%20%7C%20es%20%7C%20ko-6366f1.svg)](#for-developers)

[Live landing page](https://pkarw.github.io/marketing-automation/) · [Product Demo](#product-demo) · [Why Open Mercato Marketing Automation?](#why-open-mercato-marketing-automation-vs-klaviyo-hubspot-customerio-brevo--mautic) · [What's new in v0.6.0](#whats-new-in-v060) · [Screenshots](#screenshots) · [Requirements](#requirements-and-scope) · [Install](#installation) · [First campaign in 10 minutes](#your-first-campaign-in-10-minutes) · [Templates](#built-in-templates) · [Consent, GDPR & Deliverability](#consent-gdpr-and-deliverability) · [Troubleshooting](#troubleshooting) · [For developers](#for-developers)

</div>

## Product Demo

<div align="center">

<a href="./docs/videos/marketing-automation-v0.6.0-demo.mp4"><img src="./docs/videos/v0.6.0-thumbnail.png" alt="Marketing Automation v0.6.0 — Full-Lifecycle Commerce, 1:1 Coupons & Customer Portal: dynamic promotion codes, Coupon ROI attribution, Email Studio 2.0, Customer Portal banners with 30-day Snooze and Service Guard. Click to watch the demo." width="100%" /></a>

**[▶ Watch the v0.6.0 product demo](./docs/videos/marketing-automation-v0.6.0-demo.mp4)** (MP4, 51 seconds, 4.1 MB)

Prefer a quick look? [Watch the 13s silent overview loop](./docs/videos/marketing-automation-v0.6.0-hero-loop.mp4) (MP4, 1.3 MB) · [Open the live product landing page](https://pkarw.github.io/marketing-automation/) · [Open the local landing page](./docs/landing/index.html)

</div>

---

## Why Open Mercato Marketing Automation vs Klaviyo, HubSpot, Customer.io, Brevo & Mautic

External marketing platforms sit outside your store, warehouse, CRM and customer portal — forcing you to maintain fragile contact syncs, trust inflated gross revenue reports, and pay higher per-contact tiers every time your audience grows. **Open Mercato Marketing Automation runs natively inside your Open Mercato `v0.12+` instance**, directly on your live **CRM, Sales, Catalog, WMS and Customer Portal** data.

**What sets v0.6.0 apart:**

1. **Zero-ETL across CRM + Sales + Catalog + WMS + Customer Portal.** No external syncs or duplicated contact databases. Campaigns, broadcasts, RFM presets and product watches read live customers, deals, orders, returns, warranty claims, catalog products and warehouse inventory — while native widgets inject directly into CRM **Person / Company / Deal** tabs and the **Customer Portal** (`portal:home:before`, `portal:dashboard:before`, `portal:profile:after`).
2. **Zero per-contact SaaS tax.** Open source (MIT) and self-hosted inside your Open Mercato app — growing from 2,000 to 200,000 contacts never moves you into a higher SaaS pricing tier. You pay only for your own hosting and email/SMS transport.
3. **B2C + B2B True Net Paid Revenue & Coupon ROI.** **Overview → Revenue and ROI** calculates finance-grade **True Net Paid** revenue (paid totals minus refunds, cancelled orders excluded) with multi-currency FX conversion, separates **B2C Orders** from **B2B Won Deals**, and measures **Coupon ROI** (`Issued 1:1 codes`, `Redemption rate`, `True net revenue`, `Effective promo cost`, `AOV with code` vs `AOV without code`, `Average redeem time`).
4. **Live WMS Guardrails, Service Guard & Smart Guards.** Email Studio product cards and cart summaries check live WMS stock at send time (hide, substitute, skip or show a low-stock badge), **Service Guard** automatically pauses promotional sends while a customer has an open return or warranty claim, **Active-Deal Smart Guard** protects open deals, and **Sales-Reply Auto-Pause** steps aside the moment a prospect replies to sales.
5. **Customer Portal In-App Messaging & 30-Day Snooze.** Deliver targeted in-app banners directly inside the Customer Portal with a copyable 1:1 coupon code and persistent Dismiss, paired with a self-service **30-day Snooze** and consent audit trail on the customer's Profile page.
6. **Agent-Native MCP (37 tools) + 4 Rich Copilot Cards with HITL.** 37 `marketing_automation.*` tools registered on `@open-mercato/ai-assistant` (optional) power both external MCP agents and in-app chat, with 4 rich preview cards (`CampaignPreviewCard`, `BroadcastPreviewCard`, `FormPreviewCard`, `SegmentPreviewCard`) and draft-only human review.
7. **Encrypted PII & GDPR in its DNA.** Native Open Mercato privacy handler (export, anonymize, hard delete), encrypted free-text fields, keyed HMAC blind index (`marketing_email_index`), strict opt-in by default, RFC 8058 one-click unsubscribe, true Double Opt-In, Unsubscribe-locked 4-step CSV import, and native Resend / Postmark / Amazon SES suppression webhooks.

### Comparison at a glance

| | **Open Mercato Marketing Automation v0.6.0** | Klaviyo · HubSpot · Customer.io · Brevo | Mautic |
| :--- | :--- | :--- | :--- |
| **Where it runs** | Native inside your self-hosted Open Mercato `v0.12+` app | Hosted SaaS platforms | Standalone open-source platform |
| **Live data (Zero-ETL)** | Direct live access to **CRM + Sales + Catalog + WMS + Customer Portal** | Separate marketing database fed by integrations or ETL | Separate contact database synced via plugins or APIs |
| **1:1 coupons & cart recovery** | Native **Issue promotion code** step, **Abandoned Cart** & **Failed Checkout** recovery, **Cart summary** block with WMS guardrails & **Coupon ROI** | Mature coupon & cart flows (typically via e-commerce plugin sync) | Requires custom plugins / external integration |
| **Revenue attribution** | **True Net Paid** (refunds subtracted, cancelled dropped) + FX conversion + separated B2C Orders vs B2B Won Deals + **Coupon ROI** | Often defaults to gross placed order totals without finance-grade refund/FX alignment | Limited native revenue attribution |
| **Customer protection guards** | **Live WMS Stock Guardrails**, **Service Guard** (open returns & warranty claims), **Active-Deal Smart Guard**, **Sales-Reply Auto-Pause** | Mostly manual suppression rules; rarely sees live WMS stock or open returns/warranty claims | Manual segment rules |
| **Channels** | **Email**, **SMS**, **Customer Portal In-App Banners**, **HTTP/Webhook** (SSRF-guarded) & **Internal Staff Push** | Email + SMS + many suites also offer WhatsApp or external customer Web/Mobile Push | Email + SMS/push depending on plugins |
| **Cost model** | MIT license; zero per-contact SaaS tax | Commercial SaaS plans tiered by contacts or volume | Open source; separate infrastructure to host |
| **AI / MCP Copilot** | **37 MCP / assistant tools** + **4 rich Copilot cards** with HITL diff & draft-only review | Vendor-specific AI assistants (usually not open MCP) | Limited native agent tooling |

**Honest scope note:** v0.6.0 covers **Email, SMS, and Customer Portal In-App Messaging** for customers, plus **Internal Staff Push** (`notify_staff_push`) for sales/ops teams. It does **not** yet include WhatsApp or external customer-facing Web Push / mobile push.

---

## What's new in v0.6.0

| Pillar | What you get in v0.6.0 |
| :--- | :--- |
| **1. Native 1:1 Dynamic Coupons & Cart / Checkout Recovery** | New **`Issue promotion code`** (`issue_promotion_code`) journey step generates unique per-customer promo codes (prefix, random length, ISO-8601 validity, uses per customer, reuse unused code from the same campaign). Ships with **Abandoned Cart Recovery**, **Failed Checkout Recovery**, **B2B Cart Approval Nudge**, **Post-Delivery Review & Care**, **Expiring Quote Reminder**, and **Credit Limit Alert** templates (18 journey templates total). **Overview → Revenue and ROI** now reports **Coupon ROI**: `Issued 1:1 codes`, `Redemption rate`, `True net revenue`, `Effective promo cost`, `AOV with code` vs `AOV without code`, and `Average redeem time (hours)`. |
| **2. Email Studio 2.0** | Expands to **10 visual block types** with the new **`Coupon code`** block and **`Cart summary`** block (Vertical list or Compact grid, protected by **Live WMS stock guardrails**). Adds **conditional block visibility** (`Show block only if…` with `All conditions` / `Any condition`, persona/segment preview switcher, and `Show hidden as faded`) plus a visual **Media Library Picker** (search by name/tag, drag-and-drop upload for PNG/JPG/WebP/SVG ≤ 5 MB, or paste external URL). |
| **3. Customer Portal In-App Messaging & 30-Day Snooze** | New **`Send portal message`** (`send_portal_message`) journey step publishes native banners onto `portal:home:before` and `portal:dashboard:before` with placement, variant, priority, optional **1:1 coupon code** + **Copy code** button, CTA, expiry window and persistent **Dismiss**. Adds a native **Communication preferences and consent** widget on `portal:profile:after` with Email / SMS / Customer portal toggles, preferred language, **30-day Snooze** (`Resume earlier`) and consent audit trail. |
| **4. Service Guard & Internal Staff Push** | **Service Guard** automatically holds promotional sends while a customer has an open **return** (`sales_returns`) or **warranty claim** (`warranty_claims`), configurable in **Settings → Customer protection (Smart Guards)** with hold-until-closed and maximum hold days (default 14; transactional/DOI/service mail never held) — surfaced in `/explain`, Broadcast Preflight, and CRM Person cards (`Service Guard active · WC-…`). New **`Notify staff push`** (`notify_staff_push`) step alerts CRM owners, specific users or roles with a live lockscreen preview, **Send test to my phone**, and per-recipient **throttling** (never sent to customers). |

Everything from **v0.3.0 – v0.5.0** is included: **True Net Paid Revenue Attribution**, **Live WMS Stock Guardrails & Back-in-Stock / Price-Drop 2.0**, **RFM Presets**, **4 Rich AI Marketing Copilot Cards** (now backed by **37 AI / MCP tools**), **ABM Buying-Group**, **Sales-Reply Auto-Pause**, **Forms Studio & hosted landing pages (`/[orgSlug]/lp/[slug]`) with Double Opt-In**, **Static Lists & 4-step CSV import**, **Deliverability Health & Resend/Postmark/SES webhooks**, **Visual HTTP / Webhook step with SSRF guard**, and **SMS with GSM-7/UCS-2 counter**.

---

## Screenshots

<p align="center">
  <strong>Coupon ROI &amp; True Net Paid Revenue Attribution (Overview → Revenue and ROI)</strong><br />
  <img src="./docs/screenshots/v0.6.0/02-revenue-coupon-attribution.png" alt="Overview Revenue and ROI dashboard showing separated B2C Orders and B2B Won Deals alongside v0.6.0 Coupon ROI cards: Issued 1:1 codes, Redemption rate 66.7%, True net revenue, Effective promo cost, AOV with code vs AOV without code, Average redeem time 6.0 hours and per-campaign breakdown" width="100%" /><br />
  <em>Measure True Net Paid revenue alongside 1:1 coupon redemption rate, effective promo cost, AOV lift and average time to redemption.</em>
</p>

<table>
  <tr>
    <td width="50%">
      <strong>Native 1:1 Dynamic Coupon Step</strong><br />
      <img src="./docs/screenshots/v0.6.0/01-issue-promotion-code-inspector.png" alt="Journey canvas with Issue promotion code step selected, showing Search promotions, Code prefix SAVE, Random length 6, Code validity 2 Days, Uses per customer 1, Reuse an unused code toggle and sample code 8K4P9M" /><br />
      Issue unique per-customer promotion codes directly from any journey with configurable prefix, length, validity window, usage cap and unused-code reuse.
    </td>
    <td width="50%">
      <strong>Email Studio 2.0: Coupon &amp; Cart Summary + WMS Guardrails</strong><br />
      <img src="./docs/screenshots/v0.6.0/03-email-studio-coupon-cart-summary.png" alt="Email Studio 2.0 showing Coupon code and Cart summary blocks in the palette, Simulate WMS stock set to Low stock displaying the amber Last items in stock badge, and Cart summary inspector with Vertical list / Compact grid and Protect against warehouse shortages enabled" /><br />
      Drop <strong>Coupon code</strong> and <strong>Cart summary</strong> blocks into emails, protect cart items against warehouse shortages, and simulate stock states live.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Email Studio 2.0: Conditional Block Visibility</strong><br />
      <img src="./docs/screenshots/v0.6.0/04-email-studio-conditional-visibility.png" alt="Email Studio 2.0 showing Everyone (edit view) persona selector, Show hidden as faded toggle, and right-hand Show block only if rule builder with All conditions / Any condition and Contact language is in en" /><br />
      Show or hide any block per segment, locale or customer attribute with <code>Show block only if</code> and preview hidden blocks as faded.
    </td>
    <td width="50%">
      <strong>Customer Portal In-App Banner with 1:1 Coupon</strong><br />
      <img src="./docs/screenshots/v0.6.0/07-customer-portal-in-app-message.png" alt="Open Mercato Customer Portal Dashboard for Adam Wiśniewski showing a native in-app banner: Your cart is waiting — save 10% today with personal coupon code CART-VIP10, Copy code button, Complete order CTA and dismiss icon" /><br />
      Reach signed-in shoppers right on their Customer Portal Dashboard or Home page with a personal coupon code, one-click copy and persistent Dismiss.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Customer Portal Preferences &amp; 30-Day Snooze</strong><br />
      <img src="./docs/screenshots/v0.6.0/08-customer-portal-preference-snooze.png" alt="Customer Portal Profile showing Communication preferences and consent with Marketing email, SMS and Customer portal notifications toggles, preferred language, Marketing is paused until 2027-01-18 with Resume earlier button, and confirmation toast" /><br />
      Let customers manage Email, SMS and Portal channels, pick their language, or pause marketing for 30 days instead of unsubscribing permanently.
    </td>
    <td width="50%">
      <strong>Service Guard &amp; Smart Guards on CRM Person</strong><br />
      <img src="./docs/screenshots/v0.6.0/10-crm-person-service-guard-badge.png" alt="CRM Person card for Karolina Krawczyk showing the native Marketing tab with an amber Service Guard active WC-2026-0042 banner, Engagement score 77/100 Gold, Open deal badge, Paused after reply notice and email history" /><br />
      Open returns and warranty claims automatically trigger <strong>Service Guard</strong>, holding promotional sends and surfacing the active case right on the CRM card.
    </td>
  </tr>
</table>

---

## Requirements and scope

**Open Mercato `>= 0.12.0` (`v0.12+` only).** `v0.6.0` targets Open Mercato `0.12+` (`peerDependencies` require `>=0.12.0-0`). If you are on Open Mercato `0.11.x`, stay on `@piotrkarwatka/marketing-automation@0.3.0`. Node.js 24 or newer is required for development. See [COMPATIBILITY.md](./COMPATIBILITY.md) for details.

**Required Open Mercato modules:** `customers`, `business_rules`, `customer_accounts`.

| | Core (no optional modules) | Unlocked by `sales` / `promotions` | Unlocked by `catalog` / `wms` | Unlocked by `cart` / `checkout` / `communication_channels` |
| :--- | :--- | :--- | :--- | :--- |
| Native CRM Marketing tab (Person, Company, Deal), ABM Buying-Group, Active-Deal Smart Guard, Customer Portal banners & 30-day Snooze, Internal Staff Push | ✅ | | | |
| Email Studio 2.0 (10 blocks, conditional visibility, Media Library Picker), Brand Kit, Broadcasts, Forms Studio & Double Opt-In, Static Lists & CSV import, Deliverability Health, SMS & HTTP Webhook steps, 37 AI/MCP tools + 4 Copilot cards | ✅ | | | |
| **True Net Paid** B2C order attribution, **1:1 Dynamic Coupons & Coupon ROI**, **Service Guard** (returns & warranty claims), RFM presets, replenishment & cross-sell | | ✅ | | |
| Product cards from catalog, Price-Drop watches, **Live WMS Stock Guardrails** & **Back-in-Stock** alerts | | | ✅ | |
| **Abandoned Cart Recovery**, **Failed Checkout Recovery**, **B2B Cart Approval Nudge** (`cart`/`checkout`); **Sales-Reply Auto-Pause** (`communication_channels`) | | | | ✅ |

When optional modules are absent, the module degrades gracefully and **Overview** reports which capabilities are unavailable.

**Channels.** Customer-facing channels support **Email** (including NPS surveys), **SMS** (`send_sms`), and **Customer Portal In-App Banners** (`send_portal_message`). Internal & system actions include **Internal Staff Push** (`notify_staff_push` with throttling), **HTTP / Webhook** (`http_webhook` with SSRF guard), CRM actions (**Create deal**, **Create task**, **Add note**), in-app colleague notifications (*Tell a colleague*) and outbound signals (*Signal an outside system*).

**Current limits (v0.6.0):**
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

**Upgrading from v0.5.0:** ensure your host app is on **Open Mercato `>= 0.12.0`**, install `0.6.0`, and run `yarn generate && yarn db:migrate` to apply `Migration20261219180000_marketing_v060` (adds `marketing_issued_coupons`, `marketing_portal_messages`, `marketing_staff_push_throttles` and preference columns for portal consent & 30-day Snooze) and register the Customer Portal injection widgets and 5 new commerce MCP tools.

---

## Your first campaign in 10 minutes

1. **Check readiness.** Open **Marketing → Overview** and verify the email channel, signing secret, public URL and periodic jobs.
2. **Enable Smart Guards & Service Guard.** Under **Settings → Customer protection (Smart Guards)**, configure **Service Guard** (hold while a return or warranty claim is open), **Active-Deal Smart Guard**, and **Sales-Reply Auto-Pause**.
3. **Start from Abandoned Cart Recovery.** Go to **Campaigns → Start from a template…** and pick **Abandoned Cart Recovery** (or **Failed Checkout Recovery**).
4. **Configure 1:1 Coupon & Portal Banner.** Select the **Issue promotion code** step to pick your promotion, prefix and validity window; optionally add **Send portal message** with **Attach the 1:1 coupon from this journey** enabled.
5. **Polish the email in Email Studio 2.0.** Add a **Cart summary** block with **Protect against warehouse shortages** enabled, drop in a **Coupon code** block, test **Simulate WMS stock**, and optionally add `Show block only if` rules.
6. **Track True Net Paid & Coupon ROI.** Enable the journey and monitor **Overview → Revenue and ROI** for net paid revenue, coupon redemption rate, AOV lift and average redeem time.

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
| **Abandoned Cart Recovery** *(new in v0.6.0)* | Reminds a shopper about an open cart, then offers a 1:1 promotion code (requires `cart`). |
| **Failed Checkout Recovery** *(new in v0.6.0)* | Waits for a retry, then offers a calm payment reminder (requires `checkout`). |
| **B2B Cart Approval Nudge** *(new in v0.6.0)* | Reminds a buyer that a cart is waiting for approval (requires `cart`). |
| **Post-Delivery Review & Care** *(new in v0.6.0)* | Asks for a review after delivery unless a service case is open (requires shipping carriers). |
| **Expiring Quote Reminder** *(new in v0.6.0)* | Reminds a B2B buyer before an open quote expires. |
| **Credit Limit Alert** *(new in v0.6.0)* | Notifies the account and internal team when a customer's credit limit is exceeded. |

**Email starter templates (6)** (in **Content → Email templates**): Welcome, Product promo, Post-purchase NPS, Win back, Minimal letter, Newsletter digest.

---

## Consent, GDPR and deliverability

- **Three consent states + per-channel Portal preferences:** *Subscribed*, *No decision recorded* and *Unsubscribed / suppression* on **Audiences → Consent and suppression**, plus Email, SMS and Customer Portal toggles with **30-day Snooze** (`portal:profile:after`) and consent audit trail.
- **Strict opt-in by default:** new installations only email contacts with a recorded subscription unless you explicitly change the policy.
- **True Double Opt-In & CSV import lock:** Forms Studio supports email confirmation (`pending_doi` → SHA-256 token → `marketing_automation.doi.confirmed`), and 4-step CSV import never overwrites `Unsubscribed` to `Subscribed`.
- **Service Guard & Smart Guards:** promotional sends pause automatically during open returns/warranty claims (**Service Guard**), open sales deals (**Active-Deal Smart Guard**), or inbound sales replies (**Sales-Reply Auto-Pause**); transactional, DOI and service messages are never held.
- **Deliverability Health & ESP webhooks:** monitor Bounce rate, Spam complaint rate (Gmail/Yahoo 0.1% / 0.3% guidance), Active suppressions and Delivered 30d; ingest hard bounces and complaints automatically from **Resend**, **Postmark** and **Amazon SES**.
- **One-click unsubscribe, GDPR & encryption:** RFC 8058 one-click headers, native Open Mercato privacy handler (export, anonymize, hard delete), encrypted free-text fields, and keyed HMAC blind index (`marketing_email_index`).

---

## Troubleshooting

| Symptom | Likely cause | What to do |
| :--- | :--- | :--- |
| Contact did not receive a promotional email and CRM card shows amber `Service Guard active` | Customer has an open return (`sales_returns`) or warranty claim (`warranty_claims`) | Expected protection — close the service case or adjust **Settings → Customer protection (Smart Guards)**; inspect details on `/explain`. |
| Customer Portal banner or 30-day Snooze widget is missing | Host app is on Open Mercato `< 0.12.0` or `yarn generate` was not run after upgrading | Upgrade Open Mercato to `>= 0.12.0` and run `yarn generate && yarn db:migrate`. |
| `Notify staff push` step is skipped with `skipped: throttled` | Per-recipient throttle window was reached in `marketing_staff_push_throttles` | Expected anti-spam guard — widen or adjust the step's **Throttle window** if needed. |
| Revenue and ROI shows an amber missing-exchange-rate banner | Orders or deals exist in a currency with no FX rate to the base currency | Add the missing exchange rates in Open Mercato before treating converted totals as finance numbers. |
| Broadcast A/B **Apply winner** button is disabled | Leading variant has fewer than 10 attributed orders (`Sample too small`) | Wait for at least 10 attributed orders on the leading variant before promoting a winner by revenue. |
| Messages are refused; tracking, DOI or unsubscribe links fail | `APP_URL` and/or `OM_MARKETING_TRACKING_SECRET` not set | Set both in the environment and restart the app. |
| HTTP / Webhook step is skipped with `webhook url blocked` | **SSRF guard** blocked `localhost`, a private IP or a cloud metadata host | Point the step at a public HTTP(S) endpoint. |

---

## For developers

<details>
<summary><strong>Architecture, module inventory, local development and publishing</strong></summary>

<br />

### Module inventory (PR #11, commit `d518024`)

| Surface | Count / scope |
| :--- | :--- |
| **Compatibility** | Open Mercato `>= 0.12.0-0` (`v0.12+` only) · Node.js `>= 24` — see [COMPATIBILITY.md](./COMPATIBILITY.md) |
| **Database entities** | 40 MikroORM entities across 14 PostgreSQL migrations (v0.6.0 adds `Migration20261219180000_marketing_v060`: `marketing_issued_coupons`, `marketing_portal_messages`, `marketing_staff_push_throttles`, plus portal consent & snooze columns on `marketing_contact_preferences`) |
| **API** | 92 route files exposing 129 HTTP method handlers |
| **UI screens & widgets** | 31 backoffice screens under `/backend/marketing/*` behind 6 sidebar entries (Overview, Campaigns, Audiences, Content, Acquisition and programs, Settings) + 2 frontend screens (`/[orgSlug]/portal/marketing-preferences`, `/[orgSlug]/lp/[slug]`) + 1 dashboard widget + 3 CRM injection tabs (`detail:customers.{person,company,deal}:tabs`) + 3 Customer Portal injection widgets (`portal:home:before`, `portal:dashboard:before`, `portal:profile:after`) |
| **AI Copilot UI cards** | 4 `@open-mercato/ui/ai` preview cards (`components/ai/preview-cards.client.tsx`): `CampaignPreviewCard`, `BroadcastPreviewCard`, `FormPreviewCard`, `SegmentPreviewCard` with shared `HitlDiff` |
| **Email Studio 2.0 blocks** | 10 block types in `EmailDocumentV1`: `heading`, `text`, `image`, `button`, `product_card`, `coupon_code`, `cart_summary`, `divider`, `social`, `footer` — with conditional visibility rules, live WMS stock guardrails and Media Library Picker |
| **Email starter templates** | 6 (`welcome`, `product_promo`, `post_purchase_nps`, `win_back`, `minimal_letter`, `newsletter_digest`) |
| **Journey step types** | 20: `send_email`, `send_sms`, `send_portal_message`, `issue_promotion_code`, `notify_staff_push`, `wait`, `wait_for_event`, `if_else`, `split`, `http_webhook`, `create_deal`, `create_task`, `add_note`, `add_points`, `add_tag`, `assign_owner`, `notify`, `nps_survey`, `issue_referral_code`, `send_signal` |
| **Journey templates** | 18 (`welcome`, `win_back`, `review_request`, `nps_follow_up`, `reorder`, `birthday`, `ab_promo`, `post_purchase`, `closed_lost_winback`, `closed_won_onboarding`, `replenishment`, `cross_sell`, `abandoned_cart`, `failed_checkout`, `b2b_cart_approval`, `post_delivery_review`, `expiring_quote`, `credit_limit_alert`) |
| **AI / MCP tools** | 37 tools (all prefixed `marketing_automation.`), registered for both the MCP server and in-app chat — v0.6.0 adds 5 in `commerce-pack.ts`: `promotions.list`, `revenue.coupons`, `media.search`, `portal_messages.list`, `preferences.get_contact` |
| **Environment variables** | Required for sending: `OM_MARKETING_TRACKING_SECRET`, `APP_URL` (or `NEXT_PUBLIC_APP_URL`). Optional: `OM_MARKETING_TRACKING_SECRET_PREVIOUS`, `OM_MARKETING_ESP_RESEND_SECRET`, `OM_MARKETING_ESP_POSTMARK_SECRET`, `OM_MARKETING_SMS_ACCOUNT_SID`, `OM_MARKETING_SMS_AUTH_TOKEN`, `OM_MARKETING_SMS_FROM`, `OM_MARKETING_WEBHOOK_SECRET_<NAME>` |
| **Internationalization** | 5 locale bundles: `en`, `pl`, `de`, `es`, `ko` (2,057 keys each) |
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

`.github/workflows/publish.yml` publishes with npm Trusted Publishing (OIDC). Publish by bumping `package.json` and pushing a matching tag (e.g. `v0.6.0`).

</details>

---

## Credits and license

Originally designed and built for Open Mercato by **Michał Per** (`@michalper`) with contributions from the Open Mercato community, extracted and maintained as an independent Open Mercato marketplace module.

Released under the [MIT License](./LICENSE).
