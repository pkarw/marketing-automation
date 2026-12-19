<div align="center">

# Marketing Automation for Open Mercato

**v0.3.0 — Marketer-Ready Studio**

**Build beautiful emails from blocks, send one-off broadcasts with A/B subject tests, and automate customer journeys that branch, wait for events and stop when the goal is reached — all inside your Open Mercato backoffice.**

[![CI](https://github.com/pkarw/marketing-automation/actions/workflows/ci.yml/badge.svg)](https://github.com/pkarw/marketing-automation/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Open Mercato](https://img.shields.io/badge/Open%20Mercato-%3E%3D0.12.0-0f172a.svg)](#requirements-and-scope)
[![Locales](https://img.shields.io/badge/locales-en%20%7C%20pl%20%7C%20de%20%7C%20es%20%7C%20ko-6366f1.svg)](#for-developers)

[Watch the demo](#watch-the-demo) · [Why Open Mercato Marketing Automation?](#why-open-mercato-marketing-automation) · [Why this module](#why-marketing-automation) · [What's new](#whats-new-in-v030) · [Screenshots](#screenshots) · [Requirements](#requirements-and-scope) · [Install](#installation) · [First broadcast in 10 minutes](#your-first-broadcast-in-10-minutes) · [Use cases](#five-things-to-launch-in-your-first-week) · [Templates](#built-in-templates) · [Consent & GDPR](#consent-gdpr-and-deliverability) · [Troubleshooting](#troubleshooting) · [For developers](#for-developers)

</div>

## Watch the demo

<div align="center">

<a href="./docs/videos/marketing-automation-v0.3.0-demo.mp4"><img src="./docs/videos/v0.3.0-thumbnail.png" alt="Marketing Automation v0.3.0 — Marketer-Ready Studio: visual Email Studio, 4-step broadcast wizard, Journey Canvas 2.0 and conversion funnel. Click to watch the demo." width="100%" /></a>

**[▶ Watch the v0.3.0 product demo](./docs/videos/marketing-automation-v0.3.0-demo.mp4)** (MP4, about 48 seconds, 2.4 MB)

Prefer a quick look? [Play the short hero loop](./docs/videos/marketing-automation-v0.3.0-hero-loop.mp4) (MP4, 20 seconds, 790 KB).

</div>

---

## Why Open Mercato Marketing Automation?

Dedicated email platforms are powerful, but they usually live next to your shop rather than inside it. Marketing Automation runs **inside your Open Mercato instance**, on the customer, order and catalog data you already have.

**Four real advantages in v0.3.0:**

1. **Native inside Open Mercato — no contact sync.** Campaigns, broadcasts and segments work directly on Open Mercato customers, consent records and (with the `sales` and `catalog` modules) orders, customer value / RFM and catalog products. The Email Studio's **product card** block lets you search the catalog and drop a product into an email. There is no separate contact database to keep in sync through exports or integration glue.
2. **No per-contact SaaS pricing.** The module is open source (MIT) and self-hosted as part of your Open Mercato app. Your audience size does not move you into a higher contact tier; you pay for your own hosting and email delivery.
3. **Privacy and GDPR built in.** The module registers with Open Mercato's privacy framework for **export and erasure** (anonymize or hard delete). Free-text fields that can hold personal data — survey comments, inbound hook payloads and inbound request bodies — are declared for encryption. Contact lookup uses a module-local **blind index** (`marketing_email_index`): a keyed HMAC of the normalized email, so the index does not store the address in plain text. New installations start with **strict opt-in**, marketing emails carry **RFC 8058 one-click unsubscribe** headers, and customers manage their choices in the **preference portal**.
4. **Agent-native, with a human in control.** 13 `marketing_automation.*` AI tools are registered through Open Mercato's AI tool registry (`@open-mercato/ai-assistant`, optional), which serves both the MCP server for external agents and the in-app AI chat. The tools create or update **drafts only** — they cannot schedule or send. A draft is marked unreviewed; a person can **Show differences (Diff)**, **Approve draft** or **Discard changes**, and approving still does not publish or send.

### How it compares

| | **Open Mercato Marketing Automation v0.3.0** | What to check in Klaviyo, HubSpot, Customer.io, Brevo or Mautic |
| :--- | :--- | :--- |
| **Where it runs** | Inside your self-hosted Open Mercato app | Klaviyo, HubSpot, Customer.io and Brevo are hosted SaaS platforms; Mautic is an open-source platform you can self-host |
| **Customer data** | Works directly on Open Mercato customers, consent, orders (`sales`) and catalog (`catalog`) — no separate contact database to sync | Marketing data usually lives in the tool's own contact database, kept up to date through integrations or syncs |
| **Cost model** | MIT license; the module adds no per-contact pricing — you pay for your own hosting and email delivery | Check each vendor's pricing, which is often tied to contacts or sends |
| **Email design** | Visual block builder with 8 block types and catalog product cards, Brand Kit, 6 starter templates, per-language versions | Compare editor features for your needs |
| **Automation** | Journey canvas with If / else, Wait for an event, exit criteria and re-entry; 4-step broadcasts with A/B subject tests | Compare automation depth for your needs |
| **AI / agents** | 13 MCP / assistant tools that only create drafts, reviewed by a person | Compare AI features and how they are controlled |
| **Channels** | Email, plus internal notifications and webhooks — **no SMS, WhatsApp or push** | Many suites offer additional channels such as SMS or WhatsApp |

**Where other tools still have more:** v0.3.0 is **email-only** for customer messages (no SMS, WhatsApp or push), and there is **no abandoned-cart trigger** yet. If you need those today, a dedicated suite may still fit better.

---

## Why Marketing Automation

Most shops already have the customer data they need to market well — who signed up, who bought, who stopped buying. What they lack is a way to act on it without exporting contacts to a separate email tool. This module adds email marketing and automation directly to Open Mercato.

- **Design emails visually** from content blocks, styled with your own Brand Kit.
- **Send broadcasts** to a segment or to all subscribed customers, with an optional A/B subject test.
- **Automate journeys** that welcome new customers, follow up after a purchase, win back lapsed buyers and reward loyalty.
- **Branch and react**: split a journey with if/else, wait for a customer event, and stop a journey early when its goal is met.
- **Let AI help draft**, while a person reviews the differences and decides what goes live.
- **Stay compliant by default**: consent tracking, one-click unsubscribe, a customer preference centre and GDPR export/erasure.

The backoffice has six marketing sections: **Overview**, **Campaigns** (with **Automations** and **Broadcasts** tabs), **Audiences**, **Content** (content blocks, email templates, Brand kit), **Acquisition and programs**, and **Settings**.

---

## What's new in v0.3.0

| For marketers | What you get |
| :--- | :--- |
| **Visual Email Studio** | Build emails from 8 block types — heading, text, image, button, product card, divider, social and footer — arranged in sections with column layouts (100, 50-50, 33-67, 67-33, 33-33-33). Switch between **Desktop** and **Mobile** preview, or open the HTML code and HTML preview. |
| **Product cards from your catalog** | Search your catalog and drop a product into the email as a product card with image, price and call to action (requires the `catalog` module). |
| **Brand Kit** | Set your logo, brand colours, typography and button style once. A visual colour picker offers your Brand Kit colours as swatches, and a contrast check flags text that is hard to read. |
| **6 starter email templates** | Welcome, Product promo, Post-purchase NPS, Win back, Minimal letter and Newsletter digest — plus your own saved templates. |
| **Emails in several languages** | Keep one email with per-language versions (English, Polish, German, Spanish, Korean) and switch between them while editing. |
| **Broadcasts Studio** | One-off sends in 4 steps: **Recipients → Content and A/B → Schedule and timezones → Review and send**. Pick all subscribed customers or segments, exclude segments, and see an audience estimate. |
| **A/B subject tests** | Test two subject lines on a sample; the winner is sent to the remaining recipients after the test window. |
| **Scheduling that respects time zones** | Schedule a date and time, optionally send in each recipient's time zone with a fallback time zone, and send in batches. |
| **Auto-UTM, test send, duplicate** | Add `utm_source=open_mercato&utm_medium=email` to links automatically, send a test to yourself, and duplicate a broadcast from the list. |
| **Pre-flight review** | Before sending, the review step checks recipients, subject, unsubscribe link and from name, and shows the email preview. |
| **Journey Canvas & Engine 2.0** | New **If / else** branching and **Wait for an event** with a timeout branch. Drag steps from the palette onto a connection, drag existing steps to reorder, duplicate steps, and use **Undo / Redo**. |
| **Exit criteria and re-entry** | Stop a journey for a customer when a goal is met — for example orders, spend or days *since the journey started* — and choose whether and when a customer may enter again (never again, or after N days). Results show how many people **Stopped early**. |
| **Scalable contact lookup** | A contact email index lets inbound signups and hooks find the right customer even when your customer base is larger than 500 contacts. |
| **AI / MCP drafts with review** | AI assistants and MCP agents can prepare campaigns, broadcasts, email templates and Brand Kit changes as drafts. Drafts are marked unreviewed; a person can view the differences, approve the draft or discard the changes. Approving does not publish or send anything. |

---

## Screenshots

<table>
  <tr>
    <td width="50%">
      <strong>Visual Email Studio</strong><br />
      <img src="./docs/screenshots/01-email-studio-wysiwyg.png" alt="Email Studio block editor with the block palette, column layouts, a Nordic Roast Coffee product email with a product card, and the product card settings panel" /><br />
      Build an email from blocks: pick blocks and column layouts on the left, edit on the canvas, and adjust the selected block — here a product card — on the right.
    </td>
    <td width="50%">
      <strong>Colour picker with Brand Kit swatches</strong><br />
      <img src="./docs/screenshots/01b-email-studio-color-picker.png" alt="Email Studio with the colour picker open for a heading's text colour, showing saved Brand Kit colours as swatches" /><br />
      Choose colours visually and reuse your saved Brand Kit colours, so every email stays on brand.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Broadcasts</strong><br />
      <img src="./docs/screenshots/05-broadcasts-list.png" alt="Broadcasts list with draft, scheduled and sent broadcasts, an A/B test badge, recipients, open rate and CTR" /><br />
      All your broadcasts with status, recipients, open rate and CTR — including an A/B subject test.
    </td>
    <td width="50%">
      <strong>One email, several languages</strong><br />
      <img src="./docs/screenshots/03b-email-locale-en.png" alt="Email Studio showing the English version of a Nordic Roast Coffee product email, with language tabs for EN, PL, DE, ES and KO" /><br />
      Switch between language versions of the same email — here the English version of a product launch email.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Broadcast review before sending</strong><br />
      <img src="./docs/screenshots/04b-broadcast-wizard-review.png" alt="Step 4 of the broadcast wizard: pre-flight checks for recipients, subject, unsubscribe link and from name, next to the email preview, with Send now and Schedule broadcast buttons" /><br />
      The last step of the 4-step wizard checks recipients, subject, unsubscribe link and from name, shows the preview, and lets you send now or schedule.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Journey Canvas 2.0</strong><br />
      <img src="./docs/screenshots/07-journey-canvas-2.0.png" alt="Journey canvas for a welcome journey with an if/else branch sending different emails on the yes and no paths, followed by a wait-for-event step with timeout and event branches" /><br />
      Branch with <em>If / else</em>, then <em>Wait for an event</em> with separate paths for the event and the timeout. Exit criteria and re-entry are set from the same screen.
    </td>
    <td width="50%">
      <strong>Journey results with early exits</strong><br />
      <img src="./docs/screenshots/08-journey-stopped-early-results.png" alt="Journey results showing 39 sent, 48.7% opened, 23.1% clicked, 12 people stopped early, and the conversion funnel" /><br />
      See sends, open rate, click rate and how many people left the journey early because an exit rule matched.
    </td>
  </tr>
</table>

---

## Requirements and scope

**Open Mercato `>=0.12.0-0`.** This module targets Open Mercato `0.12+` only. It is tested against `@open-mercato/*@0.12.0` from current `main`; see [COMPATIBILITY.md](./COMPATIBILITY.md) for details. Node.js 24 or newer is required for development.

**Required Open Mercato modules:** `customers`, `business_rules`, `customer_accounts`.

| | Works without optional modules | Unlocked by `sales` | Unlocked by `catalog` |
| :--- | :--- | :--- | :--- |
| Broadcasts, Email Studio, Brand Kit, email templates | ✅ | | |
| Campaigns triggered by customer events (registered, tag added/removed, deal won/lost), inbound hooks, lead score changes | ✅ | | |
| Welcome series, birthday greetings, NPS, scoring and tiers, segments, consent | ✅ | | |
| Order and payment triggers, win-back, reorder reminders, post-purchase and review flows | | ✅ | |
| Revenue attribution, RFM and customer value, referral conversion tracking | | ✅ | |
| Product cards picked from the catalog, price-drop watches, targeting by product category | | | ✅ |

When `sales` or `catalog` is missing, the module keeps working and the **Overview** screen lists which capabilities are unavailable.

**Channels.** Customer-facing messages are **email** (including NPS survey emails). Journeys can also notify colleagues inside Open Mercato (*Tell a colleague*) and signal outside systems through webhooks (*Signal an outside system*).

**Current limits (v0.3.0):**
- No SMS, push or WhatsApp channel.
- The **Cart abandoned** trigger is listed but not available yet — it needs storefront cart sessions.
- Price watches are created through the API by your storefront, not from the backoffice screen.

**Languages:** English, Polish, German, Spanish and Korean.

---

## Installation

Install the published npm package into your Open Mercato app:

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

Then set the environment variables used for signed tracking, NPS and unsubscribe links:

```bash
APP_URL=https://your-app.example.com
OM_MARKETING_TRACKING_SECRET=replace-with-a-long-random-secret   # e.g. output of: openssl rand -hex 32
```

Until both are set, marketing messages are not sent at all, because a message with no working unsubscribe link is refused rather than delivered. `OM_MARKETING_TRACKING_SECRET_PREVIOUS` is optional and only needed while rotating the secret, so links in already-sent emails keep working.

Finally open **Marketing → Overview** (`/backend/marketing/setup`) and work through the checklist: email channel, signing secret and public URL, periodic jobs, first campaign.

**Upgrading from v0.2.0:** install the new version and run `yarn generate` and `yarn db:migrate` so the new studio tables (email templates, Brand Kit, contact email index, journey waits) are created.

---

## Your first broadcast in 10 minutes

1. **Check readiness.** Open **Marketing → Overview** and make sure the email channel, the signing secret and public URL, and the periodic jobs are marked done.
2. **Set up your Brand Kit.** Go to **Content → Brand kit**, add your logo, choose your colours and check the contrast results.
3. **Create a broadcast.** Open **Campaigns → Broadcasts → + New broadcast**.
4. **Recipients.** Choose all subscribed customers or one or more segments, and exclude segments if needed. Check the audience estimate.
5. **Content and A/B.** Write the subject (optionally add a second subject as an A/B test), set the from name and reply-to, keep **Auto-UTM** on, and design the email in the Email Studio — or start from one of the 6 starter templates. Use **Send a test to me** to check it in your inbox.
6. **Schedule and timezones.** Send now or pick a date and time, optionally in each recipient's time zone.
7. **Review and send.** Check the pre-flight results and the preview, then **Send now** or **Schedule broadcast**.
8. **Measure.** Open the broadcast's results to see sends, open rate, CTR and, for A/B tests, the variant results and winner.

---

## Five things to launch in your first week

### 1. Welcome series from a landing page or signup form
- **Goal:** turn new subscribers into first-time buyers.
- **How:** open **Acquisition and programs → Signup form**, choose **Use the Welcome template**, create a hook, and point Typeform, Tally, Zapier or your site backend at it. Or trigger on **Customer registered**.
- **Journey:** welcome email → wait 2 days → **If / else**: customers who already ordered get a different follow-up than those who haven't.
- **Exit criteria:** stop the journey once the customer places an order since the journey started.

### 2. Product launch broadcast with an A/B subject test
- **Goal:** announce a new product and learn which subject line gets more opens.
- **How:** create a broadcast, choose the audience, design the email with a product card, and turn on the A/B subject test.
- **Measure:** open rate and CTR per subject, and the winning variant.

### 3. Post-purchase follow-up: review, NPS and referral
- **Goal:** collect reviews, measure satisfaction and generate referrals.
- **How:** start from the **Post-purchase follow-up** journey template: review request → NPS survey → referral code.
- **Requires:** the `sales` module.

### 4. Win back inactive customers (90+ days)
- **Goal:** bring back customers who bought before but have gone quiet.
- **How:** start from **Win back a lapsed customer**, or send a win-back broadcast to a segment such as customers with no order for 90+ days.
- **Requires:** the `sales` module for purchase-based audiences.

### 5. Birthday and VIP loyalty
- **Goal:** reward loyal customers and encourage repeat purchases.
- **How:** start from **Birthday greeting**, define score rules under **Audiences → Scoring and tiers**, set tier thresholds in **Settings**, and trigger journeys on **Lead score changed**.

---

## Built-in templates

**Journey templates** (created disabled, with starter copy meant to be rewritten):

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

**Email starter templates** (in **Content → Email templates**): Welcome, Product promo, Post-purchase NPS, Win back, Minimal letter, Newsletter digest.

---

## Consent, GDPR and deliverability

- **Three consent states:** *Subscribed*, *No decision recorded* and *Unsubscribed / suppression*, on **Audiences → Consent and suppression**.
- **Strict opt-in per organization:** a new installation only emails people with a recorded subscription unless you allow sending to people with no recorded decision.
- **One-click unsubscribe:** signed unsubscribe links (RFC 8058) in marketing emails.
- **Preference centre:** customers can choose frequency, pause emails, or unsubscribe in the customer portal (`/portal/marketing-preferences`).
- **Suppression import:** upload a CSV of unsubscribes from your previous tool. Broadcasts leave out unsubscribed and suppressed addresses automatically.
- **Send rules:** quiet hours in the recipient's time zone, a fixed send hour, send-time optimization, and a frequency cap counted across all campaigns.
- **Deliverability guard:** a campaign whose sends keep failing is paused automatically.
- **GDPR:** export and erasure of a customer's marketing data.

---

## Troubleshooting

| Symptom | Likely cause | What to do |
| :--- | :--- | :--- |
| Nothing is sent and Overview says the email channel is missing | No tenant-wide email channel is configured | Configure an email channel in Open Mercato, then click **Check again** on **Overview**. |
| Messages are refused; tracking, unsubscribe or hooks don't work | `APP_URL` and/or `OM_MARKETING_TRACKING_SECRET` not set (or set to a known placeholder) | Set both in the environment and restart the app. |
| A broadcast's review step says the audience has 0 recipients | Nobody in the chosen audience is subscribed, or everyone is excluded | Check consent states and exclusions in step 1. |
| Campaign is enabled, but customers with no recorded consent get nothing | Strict opt-in is on | Record consent, collect opt-ins via your signup flow, or change the consent setting if your legal basis allows it. |
| Product cards can't find products; price watches or category targeting unavailable | `catalog` module not installed | Install `catalog`. |
| Win-back, post-purchase, review, reorder or revenue figures are unavailable | `sales` module not installed | Install `sales`, or use journeys and broadcasts that don't depend on orders. |
| Scheduled campaigns or broadcasts never run | Periodic jobs are not registered, or the queue worker is not running | Re-run the module setup for the organization and start the background queue worker. |
| A signup form doesn't start a journey | The campaign is not triggered by **Inbound hook received**, the hook was revoked, or the request lacks email/customer id | Check **Acquisition and programs → Inbound hooks and requests** and the request logs. |
| An AI-created item doesn't appear live | AI and MCP tools only create drafts | Open the draft, review the differences, approve it, then publish or schedule it yourself. |

---

## For developers

<details>
<summary><strong>Architecture, module inventory, local development and publishing</strong></summary>

<br />

### Module inventory (commit `733dc33`)

| Surface | Count / scope |
| :--- | :--- |
| **Database entities** | 28 MikroORM entities across 9 PostgreSQL migrations, including `marketing_email_templates`, `marketing_brand_kits`, `marketing_email_index` and `marketing_run_waits` |
| **API** | 68 route files exposing 93 HTTP method handlers, including broadcasts (create, schedule, duplicate), email templates, Brand Kit, email preview and draft review |
| **UI screens** | 24 backoffice screens under `/backend/marketing/*`, reached through 6 sidebar entries (Overview, Campaigns, Audiences, Content, Acquisition and programs, Settings) + customer portal preference centre (`/portal/marketing-preferences`) + dashboard overview widget |
| **Email document** | `EmailDocumentV1` (`version: 1`, `editorMode: blocks \| html`, `defaultLocale`, `localeOverrides`) with 8 block types: `heading`, `text`, `image`, `button`, `product_card`, `divider`, `social`, `footer` |
| **Email starter templates** | 6 (`welcome`, `product_promo`, `post_purchase_nps`, `win_back`, `minimal_letter`, `newsletter_digest`) |
| **Step types** | 12: `send_email`, `wait`, `wait_for_event`, `if_else`, `split` (A/B), `add_points`, `add_tag`, `assign_owner`, `notify`, `nps_survey`, `issue_referral_code`, `send_signal` |
| **Journey exit criteria** | Fields `since.orders.count`, `since.orders.totalGross`, `since.days` |
| **Sweep sources** | `customers`, `fulfilled_orders`, `expiring_quotes`, `birthdays`, `reorder_due` |
| **Journey templates** | 8 (`welcome`, `win_back`, `review_request`, `nps_follow_up`, `reorder`, `birthday`, `ab_promo`, `post_purchase`) |
| **AI / MCP tools** | 13, registered for both the MCP server and the in-app assistant: `marketing_automation.describe_building_blocks`, `list_campaigns`, `get_campaign`, `estimate_audience`, `create_campaign`, `save_campaign_graph`, `compile_email_document`, `get_brand_kit`, `upsert_brand_kit`, `create_broadcast`, `update_broadcast`, `create_email_template`, `update_email_template` (all prefixed `marketing_automation.`) |
| **Environment variables** | `OM_MARKETING_TRACKING_SECRET` (required for sending), `APP_URL` (or `NEXT_PUBLIC_APP_URL`; required in production), optional `OM_MARKETING_TRACKING_SECRET_PREVIOUS` for rotation |
| **Internationalization** | 5 locale bundles: `en`, `pl`, `de`, `es`, `ko` (1,494 keys each) |
| **Package contents** | The npm `files` list contains `src`, `dist`, `types`, `build.cjs`, `README.md` and `LICENSE`; `docs/` (screenshots and videos) is not included in the npm package, so use absolute GitHub URLs if npm must render the media |
| **Compatibility** | Open Mercato `>=0.12.0-0` — see [COMPATIBILITY.md](./COMPATIBILITY.md) |

### Local development

```bash
npm run install:ci   # installs Open Mercato 0.12+ (builds main while 0.12.0 is unpublished)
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

`.github/workflows/publish.yml` publishes with npm Trusted Publishing (OIDC). Publish by bumping `package.json` and pushing a matching tag.

</details>

---

## Credits and license

Originally designed and built for Open Mercato by **Michał Per** (`@michalper`) with contributions from the Open Mercato community, extracted and maintained as an independent Open Mercato marketplace module.

Released under the [MIT License](./LICENSE).
