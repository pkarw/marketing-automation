# Agent Guidelines — `@piotrkarwatka/marketing-automation`

Standalone Open Mercato module (`marketing_automation`) compliant with `create-mercato-module` (`formatVersion: 1`) and the Open Mercato Modules catalog (`https://www.openmercato.com/run/modules`).

## Always

- Read `src/modules/marketing_automation/AGENTS.md` and `.ai/specs/2026-09-28-marketing-automation-module.md` before modifying module code.
- Keep `src/modules/marketing_automation/` self-contained and portable (no `@/.mercato/generated/...` imports; use `@open-mercato/*` package imports or relative sibling imports).
- Run `npm run build` and `npm test` after every change; keep `dist/` and `types/` updated when releasing or tagging so GitHub-based `create-mercato-module install` works cleanly.
- Maintain tenant and organization scoping (`tenantId`, `organizationId`) on every entity query and route.
- Keep all 5 locales (`en`, `pl`, `de`, `es`, `ko`) in sync with zero hardcoded user-facing strings.

## Never

- Never commit credentials, `.env` files, or secrets.
- Never import ORM entities inside `src/modules/marketing_automation/lib/engine/` (the engine must remain pure and unit-testable without a database).
- Never create direct ORM relations across modules.

## Validation Commands

```bash
npm run build
npm test
```
