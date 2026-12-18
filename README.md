<div align="center">

# Marketing Automation for Open Mercato

**Visual customer journeys, A/B splits, lead scoring, RFM intelligence, referrals, price watches, and GDPR-first consent — packaged as a drop-in Open Mercato module.**

[![CI](https://github.com/pkarw/marketing-automation/actions/workflows/ci.yml/badge.svg)](https://github.com/pkarw/marketing-automation/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Open Mercato](https://img.shields.io/badge/Open%20Mercato-%3E%3D0.11.1-0f172a.svg)](https://www.openmercato.com)
[![create-mercato-module](https://img.shields.io/badge/create--mercato--module-format%20v1-10b981.svg)](https://www.openmercato.com/run/modules)
[![Locales](https://img.shields.io/badge/locales-en%20%7C%20pl%20%7C%20de%20%7C%20es%20%7C%20fr-6366f1.svg)](#internationalization)

[Features](#highlights) · [Screenshots](#screenshots) · [Architecture](#architecture) · [Quick Start](#quick-start) · [Marketplace](#open-mercato-modules-marketplace)

<br />

<img src="https://raw.githubusercontent.com/pkarw/marketing-automation/qa-evidence-pr-1/pr-1-full/02-journey-canvas.png" alt="Visual Journey Canvas with A/B Split" width="100%" />

</div>

---

## Highlights

| Pillar | What ships out of the box |
| :--- | :--- |
| **Visual Journey Canvas** | Interactive `@xyflow/react` + `@dagrejs/dagre` editor with drag-free auto-layout, event/schedule triggers, live audience condition builder, deterministic A/B splits, durable multi-day waits, revision history & restore, dry-run preview per customer, and portable JSON import/export. |
| **Deliverability & Privacy First** | Explicit per-channel consent ledger with audit trail, one-click RFC 8058 signed unsubscribe, customer portal preference centre, quiet hours (recipient time zone), cross-campaign frequency caps, pause windows, automatic deliverability circuit breaker, and full Open Mercato GDPR export & erasure handler across all personal tables. |
| **Revenue & Customer Intelligence** | 7-day linear revenue attribution, A/B auto-winner evaluation, daily RFM quintiles & 2-year projected customer value, rule-based lead scoring with derived loyalty tiers (`bronze` / `silver` / `gold`), product price-drop watches & demand reporting, referral codes & redemptions, and least-loaded sales rep lead routing. |
| **AI Authoring & Extensibility** | Built-in AI agent & tool pack for drafting campaigns and email copy with validated `{{placeholder}}` interpolation, reusable HTML content blocks (`{{block:key}}`), signed partner inbound webhooks, 5 built-in sweep sources, and graceful degradation when optional modules (`sales`, `catalog`) are not installed. |

---

## Screenshots

<table>
  <tr>
    <td width="50%">
      <strong>Campaigns & Template Library</strong><br />
      <img src="https://raw.githubusercontent.com/pkarw/marketing-automation/qa-evidence-pr-1/pr-1-full/01-campaigns.png" alt="Campaigns List" />
    </td>
    <td width="50%">
      <strong>Customer Marketing Profile & Explainability</strong><br />
      <img src="https://raw.githubusercontent.com/pkarw/marketing-automation/qa-evidence-pr-1/pr-1-full/05-customer-profile.png" alt="Customer Marketing Profile" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Saved Segments & Visual Condition Builder</strong><br />
      <img src="https://raw.githubusercontent.com/pkarw/marketing-automation/qa-evidence-pr-1/pr-1-full/06-segments.png" alt="Saved Segments" />
    </td>
    <td width="50%">
      <strong>Getting Started & Readiness Diagnostics</strong><br />
      <img src="https://raw.githubusercontent.com/pkarw/marketing-automation/qa-evidence-pr-1/pr-1-full/13-setup-readiness.png" alt="Getting Started Readiness" />
    </td>
  </tr>
</table>

<details>
<summary><strong>View more screens (Campaign Results, Score Rules, Content Blocks, Inbound Hooks, Settings)</strong></summary>
<br />

<table>
  <tr>
    <td width="50%">
      <strong>Campaign Analytics & A/B Split Results</strong><br />
      <img src="https://raw.githubusercontent.com/pkarw/marketing-automation/qa-evidence-pr-1/pr-1-full/03-campaign-results.png" alt="Campaign Results" />
    </td>
    <td width="50%">
      <strong>Lead Score Rules</strong><br />
      <img src="https://raw.githubusercontent.com/pkarw/marketing-automation/qa-evidence-pr-1/pr-1-full/07-score-rules.png" alt="Lead Score Rules" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>Reusable Content Blocks</strong><br />
      <img src="https://raw.githubusercontent.com/pkarw/marketing-automation/qa-evidence-pr-1/pr-1-full/08-content-blocks.png" alt="Content Blocks" />
    </td>
    <td width="50%">
      <strong>Signed Inbound Hooks</strong><br />
      <img src="https://raw.githubusercontent.com/pkarw/marketing-automation/qa-evidence-pr-1/pr-1-full/09-inbound-hooks.png" alt="Inbound Hooks" />
    </td>
  </tr>
</table>

</details>

---

## Architecture

```mermaid
flowchart LR
  subgraph Triggers["1. Entry Triggers"]
    E["Platform Events\n(customers, sales, catalog)"]
    S["Scheduled Sweeps\n(5 built-in sources)"]
    H["Signed Inbound Hooks\n(external webhooks)"]
  end

  subgraph Engine["2. Journey Engine & Safety Gates"]
    A["Audience Narrowing\n& Business Rules"]
    G["Safety Gates\nConsent · Quiet Hours\nFrequency Cap · Breaker"]
    X["Durable Step Executor\n10 Step Types · Wait · A/B Split"]
  end

  subgraph Outcomes["3. Delivery, Intelligence & Privacy"]
    D["Email · NPS Surveys\nNotifications · Signals"]
    I["Attribution · RFM\nLead Score & Tiers"]
    P["Customer Portal\n& GDPR Export / Erase"]
  end

  E & S & H --> A --> G --> X --> D & I
  G -. "enforces preferences" .-> P
```

### Complete Module Inventory

| Surface | Count / Scope |
| :--- | :--- |
| **Database Entities** | **24 MikroORM entities** across **7 PostgreSQL migrations** (`marketing_campaigns`, `marketing_campaign_revisions`, `marketing_campaign_triggers`, `marketing_campaign_runs`, `marketing_consents`, `marketing_consent_events`, `marketing_contact_preferences`, `marketing_message_sends`, `marketing_message_send_events`, `marketing_content_blocks`, `marketing_segments`, `marketing_segment_snapshots`, `marketing_score_rules`, `marketing_customer_score_entries`, `marketing_product_watches`, `marketing_referral_codes`, `marketing_referral_redemptions`, `marketing_survey_prompts`, `marketing_inbound_hooks`, `marketing_inbound_requests`, `marketing_value_boundaries`, `marketing_dispatch_dead_letters`, `marketing_job_runs`, `marketing_subject_erasures`) |
| **API Routes** | **53 REST endpoints** covering campaigns, visual graph saves, dry-run test dispatch, explainability, revisions, tracking pixel/clicks, RFC 8058 unsubscribe, segments + overlap + CSV export, lead scoring, customer profile & timeline, referrals, price watches, lead routing, content blocks, inbound hooks/requests, AI copy drafting, portal preferences, and readiness diagnostics |
| **UI Screens & Widgets** | **16 backoffice screens** under `/backend/marketing/*` + **Customer Portal Preference Centre** (`/portal/marketing-preferences`) + **Dashboard Overview Widget** |
| **Step Types** | `send_email`, `wait`, `split` (multi-variant A/B), `add_points`, `add_tag`, `assign_owner`, `notify`, `nps_survey`, `issue_referral_code`, `send_signal` |
| **Sweep Sources** | `customers`, `fulfilled_orders`, `expiring_quotes`, `birthdays`, `reorder_due` |
| **Background Workers** | Durable journey step runner, scheduled audience sweep runner, daily RFM & segment snapshot job, deliverability circuit breaker, weekly rep lead digest, dead-letter retry |
| **GDPR & Privacy** | Native `privacy.ts` declaration + `marketingAutomationPrivacyHandler` covering export, count, subject lookup, anonymization, legal-retention evidence, and hard-deletion |
| **Internationalization** | 5 complete locale bundles: English (`en`), Polish (`pl`), German (`de`), Spanish (`es`), French (`fr`) |

---

## Quick Start

### 1. Install into an Open Mercato app

```bash
npx create-mercato-module install @piotrkarwatka/marketing-automation
```

Or install manually with Yarn/npm and enable the third-party module:

```bash
yarn add @piotrkarwatka/marketing-automation
yarn mercato module enable @piotrkarwatka/marketing-automation --allow-third-party
yarn generate
yarn db:migrate
```

### 2. Required & Optional Dependencies

- **Required Open Mercato core modules:** `customers`, `business_rules`, `customer_accounts`
- **Optional core modules (auto-detected):** `sales` (order triggers, revenue attribution, RFM, referral conversion, reorder reminders) and `catalog` (price-drop watches and product category targeting). When absent, the module degrades gracefully and clearly reports unavailable capabilities on `/backend/marketing/setup`.

### 3. Environment Variables

Set a signing secret (minimum 32 characters) and public base URL for HMAC-signed open/click tracking, NPS survey links, and one-click unsubscribe links:

```bash
APP_URL=https://your-app.example.com
OM_MARKETING_TRACKING_SECRET=replace-with-a-random-32-byte-secret
```

Then open **`/backend/marketing/setup`** in your Open Mercato backoffice to verify your email channel, signing secret, periodic jobs, and first campaign.

---

## Local Development

Requires Node.js 24 or newer. Open Mercato is a peer. The unit suite installs `@open-mercato/*` `0.11.1-develop` so a fresh checkout can typecheck and test without a monorepo checkout. Stable `0.10.1` does not provide APIs this module imports. See [COMPATIBILITY.md](./COMPATIBILITY.md).

```bash
npm ci

# Typecheck, compile dist/ and types/, then run the Jest unit suite and the dist contract tests
npm run typecheck
npm run build
npm test
```

`npm run test:unit` is the Jest suite under `src/**/__tests__`. `npm run test:contract` is the smaller Node test-runner suite in `tests/` and needs a built `dist/`. Link a built tree into a local Open Mercato app with:

```bash
npx create-mercato-module link /path/to/your-mercato-app
```

---

## Open Mercato Modules Marketplace

This package is 100% compliant with `create-mercato-module` (`formatVersion: 1`) and ready to list on the **[Open Mercato Modules Marketplace](https://www.openmercato.com/run/modules)**:

- **Quick submit URL:** [`https://www.openmercato.com/run/submit?npm=@piotrkarwatka/marketing-automation`](https://www.openmercato.com/run/submit?npm=@piotrkarwatka/marketing-automation)
- **Marketplace registry YAML (`open-mercato/modules`):**

```yaml
id: marketing-automation
name: Marketing Automation
npm: "@piotrkarwatka/marketing-automation"
github: pkarw/marketing-automation
category: marketing-loyalty
```

### Trusted Publishing (npm)

`.github/workflows/publish.yml` publishes with **npm Trusted Publishing (OIDC)**. It does not use a long-lived `NODE_AUTH_TOKEN`. Publish by bumping `package.json` and pushing a matching tag (`v0.2.0` for version `0.2.0`).

One manual step lives on npmjs.com, not in this repo: the package owner must list this GitHub workflow (`pkarw/marketing-automation`, workflow `publish.yml`) as a trusted publisher of `@piotrkarwatka/marketing-automation`. OIDC cannot create a package name that does not exist yet; `0.1.0` is already on the registry, so later versions can publish once that publisher link exists. Details are in the workflow header.

---

## Credits & License

Originally designed and built for Open Mercato by **Michał Per** (`@michalper`) with contributions from the Open Mercato community, extracted and maintained as an independent Open Mercato marketplace module.

Released under the [MIT License](./LICENSE).
