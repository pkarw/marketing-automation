# Agent Guidelines — `@piotrkarwatka/marketing-automation`

Standalone Open Mercato module (`marketing_automation`) compliant with `create-mercato-module` (`formatVersion: 1`) and the Open Mercato Modules catalog (`https://www.openmercato.com/run/modules`).

This repository is the package. It is not a workspace inside the Open Mercato monorepo. Do not use `yarn workspace @open-mercato/marketing-automation`, `OM_ENABLE_MARKETING_AUTOMATION`, or `apps/mercato/.env`. A host app installs the published package and enables it with `yarn mercato module enable @piotrkarwatka/marketing-automation --allow-third-party`.

## Layout

| Path | Role |
|---|---|
| `src/modules/marketing_automation/` | Module source. Domain rules live in its `AGENTS.md`. |
| `src/modules/marketing_automation/**/__tests__/*.test.ts` | Jest unit suite (the monorepo's original tests). |
| `src/modules/marketing_automation/__integration__/` | Playwright specs. Not part of `npm test`; they need a host app. |
| `tests/*.test.cjs` | Contract tests against the built `dist/`. |
| `dist/`, `types/` | Build output. Commit them so a GitHub install works before `prepack`. |
| `build.cjs` | Compiler. Needs the JavaScript TypeScript API (`typescript` 6.x, not the native 7.x compiler). |
| `COMPATIBILITY.md` | Peer ranges versus Open Mercato `0.12+`. |

## Always

- Read `src/modules/marketing_automation/AGENTS.md` and `.ai/specs/2026-09-28-marketing-automation-module.md` before modifying module code.
- Keep `src/modules/marketing_automation/` self-contained and portable (no `@/.mercato/generated/...` imports; use `@open-mercato/*` package imports or relative sibling imports).
- Run `npm run typecheck`, `npm run build`, and `npm test` after every change; keep `dist/` and `types/` updated when releasing or tagging so GitHub-based `create-mercato-module install` works cleanly.
- Maintain tenant and organization scoping (`tenantId`, `organizationId`) on every entity query and route.
- Keep all 5 locales (`en`, `pl`, `de`, `es`, `ko`) in sync with zero hardcoded user-facing strings.

## Never

- Never commit credentials, `.env` files, or secrets.
- Never import ORM entities inside `src/modules/marketing_automation/lib/engine/` (the engine must remain pure and unit-testable without a database). `.dependency-cruiser.cjs` checks this.
- Never create direct ORM relations across modules.

## Validation Commands

Node `>=24`. Install with `npm run install:ci` (Open Mercato `0.12.0` is unpublished, so this builds the pinned `main` commit until the packages land on npm).

```bash
npm run install:ci
npm run typecheck
npm run build
npm test
```

`npm test` runs `test:unit` (Jest, source) and then `test:contract` (Node's test runner, `dist/`). PostgreSQL tests under `migrations/__tests__/*.pg.test.ts` skip unless `OM_MARKETING_AUTOMATION_PG_URL` is set. `npm run check:quality` runs dependency-cruiser and knip through `npx` and is not part of CI.
