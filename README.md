<div align="center">

# Marketing Automation for Open Mercato

**Turn signups into first orders, one-time buyers into regulars, and happy customers into referrals — with automated email journeys that run inside your Open Mercato backoffice.**

[![CI](https://github.com/pkarw/marketing-automation/actions/workflows/ci.yml/badge.svg)](https://github.com/pkarw/marketing-automation/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Open Mercato](https://img.shields.io/badge/Open%20Mercato-%3E%3D0.11.1-0f172a.svg)](#requirements-and-scope)
[![Version](https://img.shields.io/badge/version-0.2.0-10b981.svg)](https://github.com/pkarw/marketing-automation)
[![Locales](https://img.shields.io/badge/locales-en%20%7C%20pl%20%7C%20de%20%7C%20es%20%7C%20ko-6366f1.svg)](#for-developers)

[Why this module](#why-marketing-automation) · [Features](#whats-new-in-v020) · [Screenshots](#screenshots) · [Requirements](#requirements-and-scope) · [Install](#installation) · [First campaign in 10 minutes](#your-first-campaign-in-10-minutes) · [Use cases](#five-journeys-to-launch-in-your-first-week) · [Templates](#built-in-templates) · [Consent & GDPR](#consent-gdpr-and-deliverability) · [Troubleshooting](#troubleshooting) · [For developers](#for-developers)

<br />

<img src="./docs/screenshots/01-journey-canvas-ab.png" alt="Journey canvas of the Nordic Roast Coffee holiday A/B promotion: tag trigger, audience, announcement email, A/B split into free-delivery and 10%-discount variants, and a thank-you email" width="100%" />

*The journey canvas: Nordic Roast Coffee's holiday promotion starts when a customer gets the `swieta-promo` tag, sends an announcement, splits customers between a free-delivery offer and a 10% discount, and ends with a thank-you email.*
</div>

---

## Why Marketing Automation

Most shops already have the customer data they need to market well — who signed up, who bought, who stopped buying. What they lack is a way to act on it automatically. This module adds that layer directly to Open Mercato, so you don't have to export contacts to a separate email tool and keep two systems in sync.

- **Welcome new customers automatically** the moment they register or submit your signup form.
- **Follow up after every purchase** with a review request, an NPS survey and a referral code.
- **Win back customers who went quiet** with scheduled reminders and product recommendations.
- **Test which offer works better** with built-in A/B splits and a clear winner.
- **Reward loyalty** with lead scoring, tiers and birthday greetings.
- **Stay compliant by default**: consent tracking, one-click unsubscribe, a customer preference centre and GDPR export/erasure.

Everything is managed from six simple sections in the backoffice: **Overview**, **Campaigns**, **Audiences**, **Content**, **Acquisition and programs**, and **Settings**.

---

## What's new in v0.2.0

| For marketers | What you get |
| :--- | :--- |
| **Cleaner navigation** | The sidebar now has 6 marketing entries instead of 12. Related screens are grouped as tabs (for example *Audiences* → Segments, Scoring and tiers, Consent and suppression). |
| **Readable journey canvas** | Journeys are laid out automatically top to bottom. Waits are shown in human units (**2 days** instead of `2880 min`), A/B variants can carry names, and steps can be added inline with **+ Add step**. |
| **Split-view email editor** | Edit the message on one side and see a live preview on the other, switching between **Desktop 600px** and **Mobile 375px**. Insert variables (customer name, loyalty tier, order count…), each optionally **with a fallback** for customers with missing data, plus the unsubscribe link, recommendations and reusable content blocks. Draft copy with AI and send yourself a test. |
| **Guided audience builder everywhere** | Segments and score rules now use the same guided editor as campaigns: pick a field, an operator written as a phrase (*at least*, *is one of*) and a value — no field paths or JSON. |
| **Consent you control** | A dedicated **Consent and suppression** screen with three states — *Subscribed*, *No decision recorded*, *Unsubscribed / suppression* — and a per-organization **strict opt-in** setting. |
| **Results in percentages** | Campaign results show open rate and click rate as percentages, attributed revenue, a people-based funnel (including conversions where the `sales` module is installed), a daily chart and A/B results. |
| **Bulk actions** | Enable, disable or delete several campaigns at once. |
| **Signup form wizard** | A 3-step guide under *Acquisition and programs*: choose or create a welcome campaign → create a hook for the form → connect Typeform, Tally, Zapier or your site backend. |
| **Two new templates** | *A/B promotion test* and *Post-purchase follow-up*, for 8 ready-made journeys in total. |

---

## Screenshots

<table>
  <tr>
    <td width="50%">
      <strong>Split-view email editor</strong><br />
      <img src="./docs/screenshots/02-email-editor-split-view.png" alt="Split-view email editor: message source with a customer-name variable and fallback on the left, live Desktop 600px preview of the Nordic Roast welcome email on the right" /><br />
      Write the message on the left and watch the live preview on the right, in <em>Desktop 600px</em> or <em>Mobile 375px</em>. Insert variables such as the customer's name with a fallback, plus the unsubscribe link, recommendations and content blocks.
    </td>
    <td width="50%">
      <strong>Campaign results at a glance</strong><br />
      <img src="./docs/screenshots/03-campaign-results-ab.png" alt="Results of the holiday A/B promotion: 273 sent, 27.8% opened, 7.0% clicked, 74.5 PLN attributed revenue, and a funnel from entered to ordered afterwards" /><br />
      Sent, open rate, click rate and attributed revenue for the holiday promotion, followed by a people-based funnel from entry to order.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Results over time and step by step</strong><br />
      <img src="./docs/screenshots/03b-campaign-results-ab-chart-table.png" alt="Funnel table, daily chart of sent, opened, clicked and conversions, and a step-by-step table showing how many people went through each A/B lane" /><br />
      The funnel table, a daily chart of sends, opens, clicks and conversions, and a step-by-step breakdown that shows how many people went through each A/B lane.
    </td>
    <td width="50%">
      <strong>Guided audience builder</strong><br />
      <img src="./docs/screenshots/04-segments-audience-editor.png" alt="Segments list with the guided editor open for the segment Uśpieni 90+ dni: Number of orders at least 1 and Days since last order at least 90, with an audience preview" /><br />
      Build segments such as <em>Uśpieni 90+ dni</em> (inactive for 90+ days) by picking fields and plain-language operators — <em>Number of orders at least 1</em>, <em>Days since last order at least 90</em> — and preview who matches.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Customer marketing profile</strong><br />
      <img src="./docs/screenshots/05-customer-profile-rfm.png" alt="Marketing profile of customer Anna Kowalska: lead score 640, Gold tier, 6 orders, lifetime spend 1.2K, projected value 3.9K, NPS 9 promoter, 32 messages sent, subscribed to email" /><br />
      One view of a customer: lead score and loyalty tier, orders and spend, projected value, latest NPS, engagement, email consent and price-drop watches, plus <em>Why did they not get a campaign?</em>
    </td>
    <td width="50%">
      <strong>Signup form wizard</strong><br />
      <img src="./docs/screenshots/06-signup-form-wizard.png" alt="Acquisition and programs, Signup form tab: three steps to choose or create a welcome campaign, create a hook for the form, and connect the form" /><br />
      Connect a landing-page or newsletter form in three steps: choose or create a welcome campaign, create a hook, and point Typeform, Tally, Zapier or your site backend at it.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Customer email preferences</strong><br />
      <img src="./docs/screenshots/07-portal-preferences.png" alt="Customer portal Email preferences page: subscribed status with unsubscribe button, maximum frequency, language, and pause options for 30, 90 or 180 days" /><br />
      In the customer portal, subscribers can unsubscribe, set how often they want to hear from you, choose a language, or pause emails for 30, 90 or 180 days.
    </td>
    <td width="50%">
      <strong>Overview: ready to send</strong><br />
      <img src="./docs/screenshots/08-overview-getting-started.png" alt="Overview checklist with a green Ready to send badge and every setup step marked Done" /><br />
      The setup checklist shows what the installation still needs — email channel, signing secret and public URL, periodic jobs — and confirms when everything is ready to send.
    </td>
  </tr>
</table>

---

## Requirements and scope

**Open Mercato `>=0.11.1-0`.** The module uses APIs that are not present in the stable `0.10.1` line. It is tested against the `0.11.1-develop` snapshots; see [COMPATIBILITY.md](./COMPATIBILITY.md) for details. Node.js 24 or newer is required for development.

**Required Open Mercato modules:** `customers`, `business_rules`, `customer_accounts`.

| | Works without optional modules | Unlocked by `sales` | Unlocked by `catalog` |
| :--- | :--- | :--- | :--- |
| Campaigns triggered by customer events (registered, tag added/removed, deal won/lost), inbound hooks, lead score changes | ✅ | | |
| Welcome series, birthday greetings, NPS, scoring and tiers, segments, consent | ✅ | | |
| Order and payment triggers, win-back, reorder reminders, post-purchase and review flows | | ✅ | |
| Revenue attribution, RFM and customer value, referral conversion tracking | | ✅ | |
| Price-drop watches, targeting by product category | | | ✅ |

When `sales` or `catalog` is missing, the module keeps working and the **Overview** screen lists which capabilities are unavailable.

**Channels.** Customer-facing messages are **email** (including NPS survey emails). Journeys can also notify colleagues inside Open Mercato (*Tell a colleague*) and signal outside systems through webhooks (*Signal an outside system*).

**Current limits (v0.2.0):**
- No SMS, push or WhatsApp channel.
- The **Cart abandoned** trigger is listed but not available yet — it needs storefront cart sessions.
- The email editor is a split-view HTML editor with live preview, not a drag-and-drop block builder. Starter copy in templates is plain HTML you can adapt.
- Price watches are created through the API by your storefront, not from the backoffice screen.

**Languages:** English, Polish, German, Spanish and Korean.

---

## Installation

Link the module from GitHub into your Open Mercato app:

```bash
npx create-mercato-module link pkarw/marketing-automation
```

Or install the published npm package:

```bash
npx create-mercato-module install @piotrkarwatka/marketing-automation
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

---

## Your first campaign in 10 minutes

1. **Check readiness.** Open **Marketing → Overview**. Make sure the email channel, the signing secret and public URL, and the periodic jobs are marked done.
2. **Start from a template.** Go to **Campaigns → Start from a template…** and choose **Welcome a new customer**. The campaign is created disabled, so nothing is sent yet.
3. **Review the journey.** On the canvas you will see the trigger **Customer registered**, the audience, the welcome email, a **2 days** wait and a follow-up email.
4. **Write your message.** Select an email step and open **Edit message**. Rewrite the subject and body, insert the customer's name with **+ Variable** (add a fallback such as "there"), and check the **Desktop 600px** and **Mobile 375px** previews.
5. **Send yourself a test.** Use **Send a test to me** to see the email in your own inbox.
6. **Preview the journey for a customer.** Search for a customer under **Preview for a customer** to see every step and when it would happen. Nothing is sent.
7. **Enable it.** Click **Enable** and confirm **Publish this campaign?**. The dialog tells you how many people match and whether strict opt-in will hold any of them back.
8. **Watch it run.** Register a test customer who is subscribed, then check the campaign's **Runs** and **Results** tabs.

---

## Five journeys to launch in your first week

### 1. Welcome series from a landing page or signup form
- **Goal:** turn new subscribers into first-time buyers.
- **How:** open **Acquisition and programs → Signup form**, choose **Use the Welcome template**, create a hook, and point Typeform, Tally, Zapier or your site backend at it. Or trigger on **Customer registered**.
- **Journey:** welcome email → wait 2 days → follow-up "Anything we can help with?".
- **Measure:** open and click rates, first orders after signup, unsubscribes.

### 2. Post-purchase follow-up: review, NPS and referral
- **Goal:** collect reviews, measure satisfaction and generate referrals.
- **How:** start from **Post-purchase follow-up**.
- **Journey:** wait → review request → wait → NPS survey → issue a referral code → email with `{{referral.code}}`.
- **Measure:** reviews, NPS responses and score, referral codes used and converted.
- **Requires:** the `sales` module (orders delivered).

### 3. Win back inactive customers (90+ days)
- **Goal:** bring back customers who bought before but have gone quiet.
- **How:** start from **Win back a lapsed customer** — a daily schedule that reaches people who bought before and not for three months.
- **Journey:** "It has been a while" email with product recommendations (`{{recommendations}}`).
- **Measure:** reactivated customers, attributed revenue.
- **Requires:** the `sales` module.

### 4. A/B promo campaign test
- **Goal:** learn which offer drives more clicks or revenue.
- **How:** start from **A/B promotion test** (trigger: **Tag added to a customer**), or add an **A/B split** step to any journey.
- **Journey:** announcement → split between *10% off* and *Free shipping* → thank-you email.
- **Measure:** click rate or revenue per recipient per variant; optionally let a decisive test promote its own winner (Settings).

### 5. Birthday and VIP loyalty
- **Goal:** reward loyal customers and encourage repeat purchases.
- **How:** start from **Birthday greeting** (daily schedule, matches month and day). Define score rules under **Audiences → Scoring and tiers**, set tier thresholds in **Settings**, and trigger journeys on **Lead score changed**.
- **Measure:** birthday email engagement, customers moving up tiers, repeat purchases.
- **Note:** birthdays need the birth date field filled in on customer profiles.

---

## Built-in templates

Every template is created disabled, with starter copy meant to be rewritten. Nothing is sent until you enable it.

| Template | What it does | Needs |
| :--- | :--- | :--- |
| **Welcome a new customer** | A greeting when somebody registers, and a follow-up two days later. | Email channel |
| **Win back a lapsed customer** | Reaches people who bought before and not for three months, with recommendations. | Email channel, `sales` |
| **Ask for a review** | Asks a week after an order was delivered, once per order. | Email channel, `sales` |
| **Check satisfaction, and escalate** | Asks one NPS question, then tells the customer's owner when the answer is poor. | Email channel |
| **Remind when it is time to reorder** | Reminds a customer when something they buy regularly is due, based on their own purchase interval. | Customers who bought the same product at least three times, `sales` |
| **Birthday greeting** | Sends a greeting on the day, once a year. | Birth date on customer profiles |
| **A/B promotion test** | Announces a promotion, then tests two offers (10% off vs free shipping). | Email channel |
| **Post-purchase follow-up** | Asks for a review, then an NPS score, then shares a referral code. | Email channel, `sales` |

---

## Consent, GDPR and deliverability

- **Three consent states:** *Subscribed*, *No decision recorded* and *Unsubscribed / suppression*, visible and searchable on **Audiences → Consent and suppression**, where you can also record a customer's decision with a reason.
- **Strict opt-in per organization:** the setting *Allow sending when no email consent is recorded* decides whether people with no recorded decision can be emailed. A new v0.2.0 installation starts with strict opt-in (only subscribed people receive email). Organizations upgraded from v0.1.0 keep the old behaviour and see a notice in Settings.
- **One-click unsubscribe:** signed unsubscribe links (RFC 8058) in marketing emails; an unsubscribe is never silently reversed.
- **Preference centre:** customers can choose frequency, pause emails for a while, or unsubscribe in the customer portal (`/portal/marketing-preferences`).
- **Suppression import:** upload a CSV of unsubscribes from your previous tool. It can only unsubscribe people — a CSV is not consent.
- **Send rules:** quiet hours in the recipient's time zone, a fixed send hour, send-time optimization, and a frequency cap counted across all campaigns.
- **Deliverability guard:** a campaign whose sends keep failing is paused automatically to protect your sending domain.
- **GDPR:** export and erasure of a customer's marketing data, available from the customer profile and through Open Mercato's privacy handling.

---

## Troubleshooting

| Symptom | Likely cause | What to do |
| :--- | :--- | :--- |
| Nothing is sent and Overview says the email channel is missing | No tenant-wide email channel is configured | Configure an email channel in Open Mercato, then click **Check again** on **Overview**. |
| Messages are refused; tracking, unsubscribe or hooks don't work | `APP_URL` and/or `OM_MARKETING_TRACKING_SECRET` not set (or set to a known placeholder) | Set both in the environment and restart the app. |
| Campaign is enabled, but customers with no recorded consent get nothing | Strict opt-in is on (default for new v0.2.0 installs) | Record consent for those customers, collect opt-ins via your signup flow, or change *Allow sending when no email consent is recorded* in **Settings** if your legal basis allows it. The publish dialog shows how many matching people have no recorded consent. |
| Win-back, post-purchase, review, reorder or revenue figures are unavailable | `sales` module not installed | Install `sales`, or use journeys that don't depend on orders. |
| Price watches or category targeting unavailable | `catalog` module not installed | Install `catalog`. |
| Scheduled campaigns (win-back, birthdays, reorder) never run | Periodic jobs are not registered | Re-run the module setup for the organization; **Overview** reports this check. |
| Jobs stay queued | Queue worker not running | Start the background queue worker. |
| A signup form or external tool doesn't start a journey | The campaign is not triggered by **Inbound hook received**, the hook was revoked, or the request lacks email/customer id | Check **Acquisition and programs → Inbound hooks and requests** and the request logs. Public pages should post through your backend, because the hook URL contains a secret token. |
| Messages arrive later than expected | Quiet hours, fixed send hour or frequency cap held them back | Check the campaign's send rules and the customer's profile explanation *Why did they not get a campaign?*. |

---

## For developers

<details>
<summary><strong>Architecture, module inventory, local development and publishing</strong></summary>

<br />

```mermaid
flowchart LR
  subgraph Triggers["1. Entry triggers"]
    E["Platform events\n(customers, sales, catalog)"]
    S["Scheduled sweeps\n(5 built-in sources)"]
    H["Signed inbound hooks\n(external webhooks / forms)"]
  end

  subgraph Engine["2. Journey engine and safety gates"]
    A["Audience narrowing"]
    G["Safety gates\nConsent · Quiet hours\nFrequency cap · Breaker"]
    X["Durable step executor\n10 step types · Wait · A/B split"]
  end

  subgraph Outcomes["3. Delivery, intelligence and privacy"]
    D["Email · NPS surveys\nNotifications · Signals"]
    I["Attribution · RFM\nLead score and tiers"]
    P["Customer portal\nGDPR export / erasure"]
  end

  E & S & H --> A --> G --> X --> D & I
  G -. "enforces preferences" .-> P
```

### Module inventory (v0.2.0)

| Surface | Count / scope |
| :--- | :--- |
| **Database entities** | 24 MikroORM entities across 7 PostgreSQL migrations |
| **API** | 58 route files exposing 79 HTTP method handlers (campaigns, bulk actions, graph saves, preview, render, revisions, tracking, unsubscribe, consents and suppression import, segments, scoring, profiles, referrals, price watches, lead routing, content blocks, inbound hooks/requests, AI copy, portal preferences, readiness) |
| **UI screens** | 18 backoffice screens under `/backend/marketing/*`, reached through 6 sidebar entries (Overview, Campaigns, Audiences, Content, Acquisition and programs, Settings) + customer portal preference centre (`/portal/marketing-preferences`) + dashboard overview widget |
| **Step types** | `send_email`, `wait`, `split` (A/B), `add_points`, `add_tag`, `assign_owner`, `notify`, `nps_survey`, `issue_referral_code`, `send_signal` |
| **Sweep sources** | `customers`, `fulfilled_orders`, `expiring_quotes`, `birthdays`, `reorder_due` |
| **Templates** | 8 (`welcome`, `win_back`, `review_request`, `nps_follow_up`, `reorder`, `birthday`, `ab_promo`, `post_purchase`) |
| **Environment variables** | `OM_MARKETING_TRACKING_SECRET` (required for sending), `APP_URL` (or `NEXT_PUBLIC_APP_URL`; required in production), optional `OM_MARKETING_TRACKING_SECRET_PREVIOUS` for rotation |
| **Internationalization** | 5 locale bundles: `en`, `pl`, `de`, `es`, `ko` |
| **Canvas** | `@xyflow/react` rendering with `@dagrejs/dagre` layout |
| **Compatibility** | Open Mercato `>=0.11.1-0` — see [COMPATIBILITY.md](./COMPATIBILITY.md) |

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

`.github/workflows/publish.yml` publishes with npm Trusted Publishing (OIDC). Publish by bumping `package.json` and pushing a matching tag (e.g. `v0.2.0`).

</details>

---

## Credits and license

Originally designed and built for Open Mercato by **Michał Per** (`@michalper`) with contributions from the Open Mercato community, extracted and maintained as an independent Open Mercato marketplace module.

Released under the [MIT License](./LICENSE).
