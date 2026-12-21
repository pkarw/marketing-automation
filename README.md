<div align="center">

# 📣 Marketing Automation

**Native zero-ETL Marketing Automation for Open Mercato `v0.12+` — zero per-contact SaaS tax, encrypted PII, AI/MCP native.**

[![Version](https://img.shields.io/badge/version-v1.0.0%20GA-2563eb?style=for-the-badge)](https://github.com/pkarw/marketing-automation/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/pkarw/marketing-automation/ci.yml?branch=main&style=for-the-badge&label=CI)](https://github.com/pkarw/marketing-automation/actions/workflows/ci.yml)
[![Open Mercato](https://img.shields.io/badge/Open%20Mercato-v0.12%2B-0f172a?style=for-the-badge)](./COMPATIBILITY.md)
[![License: MIT](https://img.shields.io/badge/license-MIT-22c55e?style=for-the-badge)](./LICENSE)
[![Tests](https://img.shields.io/badge/tests-2%2C070%2B%20unit%20%C2%B7%2029%20E2E-16a34a?style=for-the-badge)](#security)
[![OpenAPI](https://img.shields.io/badge/OpenAPI-228%20routes-f97316?style=for-the-badge)](#features)
[![Locales](https://img.shields.io/badge/locales-EN%20PL%20DE%20ES%20KO-6366f1?style=for-the-badge)](#features)
[![Watch demo](https://img.shields.io/badge/%E2%96%B6%20Watch%20demo-48s%20on%20YouTube-ff0000?style=for-the-badge&logo=youtube&logoColor=white)](https://youtu.be/01qq5662js8)

[⚡ Quick Start](#quick-start) · [🖼️ Gallery](#gallery) · [🎬 Demo](#demo) · [✨ Features](#features) · [⚔️ vs SaaS](#vs-saas) · [🔐 Security](#security) · [🌐 Website](https://marketingauto.app)

<a id="demo"></a>

<a href="https://youtu.be/01qq5662js8"><img src="https://img.youtube.com/vi/01qq5662js8/maxresdefault.jpg" alt="▶ Watch the 48-second voiced MarketingAuto product tour on YouTube" width="860" /></a>

**[▶️ Watch the 48s voiced product tour on YouTube](https://youtu.be/01qq5662js8)** · [🌐 marketingauto.app](https://marketingauto.app)

Earlier demos: [v0.12.0](./docs/videos/marketing-automation-v0.12.0-demo.mp4) · [v0.11.0](./docs/videos/marketing-automation-v0.11.0-demo.mp4) · [v0.10.0](./docs/videos/marketing-automation-v0.10.0-demo.mp4) · [v0.9.0](./docs/videos/marketing-automation-v0.9.0-demo.mp4) · [v0.8.0](./docs/videos/marketing-automation-v0.8.0-demo.mp4) · [v0.7.0](./docs/videos/marketing-automation-v0.7.0-demo.mp4) · [v0.6.0](./docs/videos/marketing-automation-v0.6.0-demo.mp4) · [v0.5.0](./docs/videos/marketing-automation-v0.5.0-demo.mp4)

</div>

---

<a id="quick-start"></a>

## ⚡ Quick Start

**30 seconds · Open Mercato `v0.12+` · Node `>=24`**

```bash
npm install @piotrkarwatka/marketing-automation
yarn mercato module enable @piotrkarwatka/marketing-automation --allow-third-party
yarn generate && yarn db:migrate
```

Set `OM_MARKETING_TRACKING_SECRET` (32+ chars) and `APP_URL` before live sends.

```bash
npx create-mercato-module install @piotrkarwatka/marketing-automation
# or: npx create-mercato-module link pkarw/marketing-automation
```

Optional: `TENANT_DATA_ENCRYPTION=true` + `LOOKUP_HASH_PEPPER`.

---

<a id="gallery"></a>

## 🖼️ Gallery

Click any thumbnail for the full-resolution screenshot.

<table>
  <tr>
    <td align="center">
      <a href="./docs/screenshots/v1.0.0/01-playbook-gallery.png"><img src="./docs/screenshots/v1.0.0/01-playbook-gallery.png" width="260" alt="Playbook and blueprint gallery" /></a><br/>
      <sub><b>Playbook Gallery</b></sub>
    </td>
    <td align="center">
      <a href="./docs/screenshots/v1.0.0/03-omnichannel-whatsapp-push-inapp.png"><img src="./docs/screenshots/v1.0.0/03-omnichannel-whatsapp-push-inapp.png" width="260" alt="WhatsApp, Customer Web Push and Rich In-App" /></a><br/>
      <sub><b>WhatsApp · Push · In-App</b></sub>
    </td>
    <td align="center">
      <a href="./docs/screenshots/v1.0.0/04-developers-api-webhooks.png"><img src="./docs/screenshots/v1.0.0/04-developers-api-webhooks.png" width="260" alt="Developers API and webhook playground" /></a><br/>
      <sub><b>API &amp; Webhooks</b></sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <a href="./docs/screenshots/v1.0.0/05-sla-aimd-benchmark.png"><img src="./docs/screenshots/v1.0.0/05-sla-aimd-benchmark.png" width="260" alt="High-volume SLA console with AIMD" /></a><br/>
      <sub><b>High-Volume SLA</b></sub>
    </td>
    <td align="center">
      <a href="./docs/screenshots/v0.12.0/01-migration-studio.png"><img src="./docs/screenshots/v0.12.0/01-migration-studio.png" width="260" alt="Migration Studio for Klaviyo, Mailchimp, Brevo and HubSpot" /></a><br/>
      <sub><b>Migration Studio</b></sub>
    </td>
    <td align="center">
      <a href="./docs/screenshots/v0.12.0/03-journey-shadow-run-canary.png"><img src="./docs/screenshots/v0.12.0/03-journey-shadow-run-canary.png" width="260" alt="Journey shadow-run persona simulator and canary" /></a><br/>
      <sub><b>Shadow-Run &amp; Canary</b></sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <a href="./docs/screenshots/v0.12.0/04-sender-pools-bimi.png"><img src="./docs/screenshots/v0.12.0/04-sender-pools-bimi.png" width="260" alt="Sender pools and BIMI/VMC" /></a><br/>
      <sub><b>Sender Pools &amp; BIMI</b></sub>
    </td>
    <td align="center">
      <a href="./docs/screenshots/v0.12.0/05-compliance-center.png"><img src="./docs/screenshots/v0.12.0/05-compliance-center.png" width="260" alt="Enterprise compliance center" /></a><br/>
      <sub><b>Compliance Center</b></sub>
    </td>
    <td align="center">
      <a href="./docs/screenshots/v0.11.0/01-guided-tours-launcher.png"><img src="./docs/screenshots/v0.11.0/01-guided-tours-launcher.png" width="260" alt="Native guided tours launcher" /></a><br/>
      <sub><b>Native Guided Tours</b></sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <a href="./docs/screenshots/v0.11.0/07-production-readiness.png"><img src="./docs/screenshots/v0.11.0/07-production-readiness.png" width="260" alt="Production readiness score" /></a><br/>
      <sub><b>Production Readiness</b></sub>
    </td>
    <td align="center">
      <a href="./docs/screenshots/v0.11.0/08-revenue-waterfall.png"><img src="./docs/screenshots/v0.11.0/08-revenue-waterfall.png" width="260" alt="Revenue and ROI waterfall" /></a><br/>
      <sub><b>Revenue &amp; ROI</b></sub>
    </td>
    <td align="center">
      <a href="./docs/screenshots/v0.9.0/04-email-studio-erp-blocks.png"><img src="./docs/screenshots/v0.9.0/04-email-studio-erp-blocks.png" width="260" alt="Email Studio with live ERP blocks" /></a><br/>
      <sub><b>Email Studio</b></sub>
    </td>
  </tr>
</table>

---

<a id="features"></a>

## ✨ Features

Cumulative `v0.1.0` → `v1.0.0` GA. Every earlier capability stays in the product.

| | |
| :--- | :--- |
| 📧 **Campaigns & Email Studio** | Broadcasts, Brand Kit, Email Studio 2.0, live ERP blocks, 21 templates, 12 industry playbooks |
| 🗺️ **Visual Journeys & Canary** | Visual canvas, A/B + Thompson bandit, approvals, immutable versions, shadow-run, canary rollback |
| 🎯 **Segments / RFM / Scoring** | Dynamic segments, static lists, lead scoring, RFM, quizzes, holdouts, Fatigue Cap 2.0 |
| 🏭 **Native ERP / CRM / Sales / WMS** | CRM tabs, quotes/invoices/shipments, overdue-invoice guard, back-in-stock, WMS stock, ABM |
| 📱 **Omnichannel** | Email, SMS, WhatsApp, Customer Web Push, Rich In-App, portal, Slack/Teams, paid-ad sync |
| 🔐 **Privacy / GDPR / Encryption** | Strict opt-in, DOI, RFC 8058, GDPR/PKE packs, AES-GCM tenant encryption, 87/87 tables |
| 🚚 **Migration & Guided Tours** | Klaviyo / Mailchimp / Brevo / HubSpot import, 5 guided tours (23 steps), production readiness |
| 🔌 **Public API / SDK v1.0 & SLA** | Frozen SDK `1.0.0`, OpenAPI 3.1, 228 routes, signed webhooks, p50/p95/p99 + AIMD |
| 🤖 **AI Assistant & MCP** | 109 MCP tools, HITL Copilot cards, AI growth briefings, CommandBus undo/redo |

---

<a id="vs-saas"></a>

## ⚔️ vs SaaS

| | **This module** | **Klaviyo / HubSpot / Customer.io / Brevo** | **Mautic** |
| :--- | :--- | :--- | :--- |
| 🏭 **Zero-ETL ERP / CRM / WMS** | Native Open Mercato `v0.12+` live data | Zapier / webhook / ETL copies | External sync plugins |
| 💸 **Per-contact tax** | **$0** — MIT, self-hosted | Escalating contact tiers | Self-hosted, separate stack |
| 🔐 **Encryption + GDPR / PKE** | AES-GCM tenant maps + signed audit packs | Manual DSAR exports | No tenant AES-GCM maps |
| ↩️ **Undo / Redo + ActionLog** | CommandBus mutations, atomic writes | Add-on or export-only audit | Logs without a first-class undo bus |
| 🤖 **Agent-native MCP** | 109 MCP tools, 100% HITL | Closed proprietary copilots | No native MCP / Copilot cards |
| 📱 **Omnichannel in-ERP** | Email, SMS, WhatsApp, Push, In-App | Channel setup often off-platform | Plugins, extra ops |

---

<a id="security"></a>

## 🔐 Security

Verified `v1.0.0` GA numbers only.

| Metric | Value |
| :--- | :--- |
| 🗄️ Tables | **87** · privacy, data-exit, encryption |
| 🔑 Encryption maps | **704** |
| 📡 OpenAPI routes | **228** |
| 🌐 Locales | **3,502 × 5** (`en` `pl` `de` `es` `ko`) |
| 🧪 Tests | **2,070** unit · **20** contract · **51** security · **22** live-Postgres atomicity · **29/29** Playwright E2E (`TC-MA-050`–`TC-MA-058`) |
| 🚦 CI gates | **9** automated |

Staff writes go through CommandBus. Outbound HTTP is SSRF-safe. Token compares are timing-safe.

---

<details>
<summary>📜 Release History (v0.1.0 → v1.0.0 GA)</summary>

- **v1.0.0 GA** — Playbooks, WhatsApp / Push / In-App, frozen SDK, SLA + AIMD · [demo](./docs/videos/marketing-automation-v1.0.0-demo.mp4)
- **v0.12.0** — Migration Studio, journey shadow-run + canary, sender pools + BIMI, compliance center · [demo](./docs/videos/marketing-automation-v0.12.0-demo.mp4)
- **v0.11.0** — Guided tours, quiet hours, DLQ replay, production readiness, revenue waterfall · [demo](./docs/videos/marketing-automation-v0.11.0-demo.mp4)
- **v0.10.0** — One-click Email/SMS wizards, Slack/Teams/n8n/Make/Zapier, public SDK, GA4/PostHog · [demo](./docs/videos/marketing-automation-v0.10.0-demo.mp4)
- **v0.9.0** — B2B quote-to-cash, overdue-invoice guard, bandit, live ERP blocks, warmup, sunset, ad sync · [demo](./docs/videos/marketing-automation-v0.9.0-demo.mp4)
- **v0.8.0** — Zero-party quizzes, loyalty & referral 2.0, AI growth strategist, Fatigue Cap 2.0 · [demo](./docs/videos/marketing-automation-v0.8.0-demo.mp4)
- **v0.7.1** — Privacy / GDPR, data-exit, and encryption-map hardening
- **v0.7.0** — Holdout lift, cohorts, send-time optimization, approvals, multi-brand · [demo](./docs/videos/marketing-automation-v0.7.0-demo.mp4)
- **v0.6.0** — Native coupons, abandoned-cart recovery, Email Studio 2.0, portal banners, staff push · [demo](./docs/videos/marketing-automation-v0.6.0-demo.mp4)
- **v0.5.0** — True net paid revenue, back-in-stock, price-drop, WMS guardrails, RFM, ABM · [demo](./docs/videos/marketing-automation-v0.5.0-demo.mp4)
- **v0.4.0** — CRM tabs, Forms Studio, double opt-in, static lists, ESP webhooks, HTTP/SMS steps
- **v0.3.0** — Visual journeys, broadcasts, segments, lead scoring, Brand Kit, Email Studio, RFC 8058
- **v0.1.0–v0.2.0** — Campaigns, triggers, audience conditions, delayed action chains

</details>

---

<div align="center">

**[🌐 Live landing page](https://pkarw.github.io/marketing-automation/)** · MIT · [LICENSE](./LICENSE)

Originally designed for Open Mercato by **Michał Per** (`@michalper`). Maintained as an independent marketplace module.

</div>
