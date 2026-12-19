# Open Mercato Marketing Automation — Product Landing Page

100% static, self-contained HTML/CSS/JS product landing page for `@piotrkarwatka/marketing-automation` `v0.7.0` (Open Mercato `v0.12+`).

## Quick Local Preview

```bash
cd docs/landing
python3 -m http.server 8080
# Open http://localhost:8080
```

Serve from `docs/` if you want the relative `../videos/` and `../screenshots/` paths to resolve the same way GitHub Pages does:

```bash
cd docs
python3 -m http.server 8080
# Open http://localhost:8080/landing/
```

## Assets

- Hero loop: `../videos/marketing-automation-v0.7.0-hero-loop.mp4`
- Full demo: `../videos/marketing-automation-v0.7.0-demo.mp4`
- Poster: `../videos/v0.7.0-thumbnail.png`
- Screenshots: `../screenshots/v0.7.0/`

GitHub Pages publishes this folder through `.github/workflows/pages.yml`, which copies `docs/landing/`, `docs/videos/`, and `docs/screenshots/` into `_site/` and rewrites `../videos/` / `../screenshots/` to `./videos/` / `./screenshots/`.

## Features Included

- **Dual Theme:** Crisp Dark Mode default (`#09090B`) + high-contrast Light Mode toggle persisted in `localStorage`.
- **Bilingual `EN / PL`:** Default `EN` with instant client-side switch to `PL`.
- **Interactive Bento Showcase:** Category filters + full-resolution Lightbox for real `v0.7.0` product screenshots.
- **Zero-ETL Architecture Diagram & Honest Comparison Table:** Side-by-side vs Klaviyo, HubSpot, Customer.io, Brevo, and Mautic.
- **Agent-Native MCP Playground & 3-Step Setup:** Real `marketing_automation.*` tool calls and copy-paste Yarn/CLI installation.
- **v0.7.0 pillars:** Global Holdout & Incremental Lift, Cohort Retention / Predictive LTV & Explainable STO, Enterprise Campaign Approval Workflows & Pre-Flight Guardrails, Multi-Store / Multi-Brand Workspace Isolation.
