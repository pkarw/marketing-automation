# @piotrkarwatka/marketing-automation

Visual marketing automation campaigns for [Open Mercato](https://github.com/open-mercato/open-mercato): triggers, audience conditions, and delayed action chains.

## Install in an Open Mercato app

Install from npm:

```sh
npx create-mercato-module install @piotrkarwatka/marketing-automation
```

Apps created by `create-mercato-app` install npm versions only 5 days after publication (Yarn `npmMinimalAgeGate`). To install a new version sooner, add `--preapprove-package`: it adds only this package to the app's `npmPreapprovedPackages`.

Or install directly from GitHub (`@<version>` selects a release tagged by `create-mercato-module`):

```sh
npx create-mercato-module install pkarw/marketing-automation
npx create-mercato-module install pkarw/marketing-automation@0.1.0
```

After installation, run `yarn generate` and apply the module migrations with `yarn db:migrate`.

## Development

Develop in your existing Open Mercato app and publish releases with [`create-mercato-module`](https://github.com/open-mercato/create-mercato-module). To link this repository as the live source of the module inside your app:

```sh
npx create-mercato-module link pkarw/marketing-automation
```

The tool checks out this repository in the app's `.mercato/module-repos/marketing_automation` directory, backs up any existing local copy, and symlinks `src/modules/marketing_automation` to the checkout.

### Local build & tests

```sh
npm run build
npm test
```

## Open Mercato Modules Marketplace

This package complies with `create-mercato-module` (`mercatoModule.formatVersion: 1`) and the [Open Mercato Modules](https://www.openmercato.com/run/modules) catalog requirements (`open-mercato` / `open-mercato-module` keywords and GitHub topics, `src/modules/marketing_automation/index.ts`, built `dist/modules/marketing_automation/` and `types/`, MIT license).

Submit or refresh the catalog entry at:

- https://www.openmercato.com/run/submit?npm=@piotrkarwatka/marketing-automation

Or open a PR against [`open-mercato/modules`](https://github.com/open-mercato/modules) adding `modules/github/pkarw/marketing-automation.yml` (GitHub-only) or `modules/@piotrkarwatka/marketing-automation.yml` (after npm publish):

```yaml
npm: "@piotrkarwatka/marketing-automation"
github: pkarw/marketing-automation
category: marketing-loyalty
tags: [marketing, campaigns, automation, journeys]
summary: "Visual marketing automation campaigns: triggers, audience conditions, consent gates, and delayed action chains."
whenToUse: "Use when your Open Mercato app needs event-driven or scheduled marketing journeys with consent and frequency controls."
whenNotToUse: "Do not use for transactional order or auth emails; those belong in core communication channels."
```

## Trusted Publishing

Configure this package's trusted publisher on npmjs.com for owner `pkarw`, repository `marketing-automation`, and workflow filename `publish.yml`. Then dispatch the included GitHub Actions workflow or push a `v<version>` tag matching `package.json`.

## Specifications

- [Module Specification](.ai/specs/2026-09-28-marketing-automation-module.md)
- [Full Port Roadmap](.ai/specs/2026-09-28-marketing-automation-full-port-roadmap.md)
- [Journey Exit Criteria](.ai/specs/2026-10-01-marketing-journey-exit-criteria.md)
- [Phased Delivery Plan](.ai/specs/2026-10-02-marketing-automation-phased-delivery.md)

## License

MIT — see [LICENSE](LICENSE).
