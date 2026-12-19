# Open Mercato compatibility

This package is a standalone module. It targets Open Mercato **0.12+ only**.

| Line | Where it lives | Result |
|---|---|---|
| `0.10.1` | npm `latest` | Not supported. |
| `0.11.1-develop.*` | npm `develop` dist-tag | Not supported. |
| `0.12.0` | `open-mercato/open-mercato` `main` (`package.json` version). Not on npm at the time of this audit. | Dev dependency used by `npm run typecheck` and `npm test`. CI builds commit `f6a30d7adb5fc999d7eb45984d89d4c7b77cce7d` until `0.12.0` is published. |

`peerDependencies` for `@open-mercato/*` are `>=0.12.0-0`. That range matches unpublished `0.12.0` and later 0.12 releases. It does not match `0.10.1` or `0.11`.

## Why the floor is `0.12`

The module is developed and tested against Open Mercato `main`, which is `0.12.0`. Hosts still on `0.11` should stay on an earlier release of this package.

Verified against installed `@open-mercato/*@0.12.0`:

| Contract | 0.12 fact |
|---|---|
| Deal–person table | `customer_deal_people` (`person_entity_id`, `is_primary`) |
| Other CRM tables | `customer_entities`, `customer_deals`, `customer_deal_companies`, `customer_deal_stage_transitions`, `customer_person_company_links` |
| Deal events | `customers.deal.created`, `customers.deal.updated`, `customers.deal.won`, `customers.deal.lost`. There is still no `customers.deal.stage_changed`; `customers.deal.updated` carries `id`, `tenantId`, `organizationId`. |
| Canonical CRM writes | `customers.interactions.create` (`interactionType`, `ownerUserId`, `dealId`). `customers.activities.create` remains a deprecated adapter onto interactions. `customers.comments.create` writes `customer_comments`. `customers.todos.create` has no assignee and maps `createdByUserId` to `authorUserId`. |
| Deals / tags | `customers.deals.create`, `customers.tags.assign` |
| Injection spots | `detail:customers.person:tabs`, `detail:customers.company:tabs`, `detail:customers.deal:tabs` |
| UI | `@open-mercato/ui` primitives and backend helpers this module imports, including `HelpTip` and `DataTable.titleHelp` |
| AI | `@open-mercato/ai-assistant` `AiAgentDefinition` (`uiParts?: string[]`) and `lib/model-factory` |
| ORM | Entities use `@mikro-orm/decorators/legacy` |

## Other peer ranges

Aligned with what Open Mercato `0.12.0` installs:

| Peer | This package | Notes |
|---|---|---|
| `zod` | `>=4.0.0` | `setup.ts` and its test call `z.uuid()`, which is Zod 4. Open Mercato depends on `zod` `^4.6.6`. |
| `@tanstack/react-table` | `>=8.0.0` | Screens import `LegacyColumnDef` from `@tanstack/react-table/legacy`. Open Mercato installs table `^9.2.3`, which provides that entry. |
| `next` | `>=15.0.0` | The host app at Open Mercato `0.12.0` is `next@16.4.5`. The canvas uses `next/dynamic` only. |
| `ai` | `>=6.0.0` (optional) | This module dynamically loads `generateText`. The host installs `ai` `^7`. |
| `awilix` | `>=12.0.0` | The host installs `^13`. |
| `lucide-react` | `>=0.400.0` | Satisfied by the host's `^1.34.0`. |
| `@mikro-orm/*` | `>=7.1.0` | Host and this package use `^7.1.14`. Entities use `@mikro-orm/decorators/legacy`. |

`npm run typecheck` follows those packages' TypeScript sources. MikroORM nests its own `kysely`, and a second copy makes `Kysely` from `@mikro-orm/sql` incompatible with `Kysely` from the top-level package (`#private` differs). `overrides.kysely` pins every copy to `0.29.9`. The two `*.pg.test.ts` files import that same package and skip unless `OM_MARKETING_AUTOMATION_PG_URL` is set.

## Undeclared imports in the Open Mercato packages

`@open-mercato/shared@0.12.0` imports `tailwind-merge` and `clsx` from `lib/utils` without listing them in its own `dependencies`. `@open-mercato/ui` imports `class-variance-authority` and Radix packages the same way. A host app created from the monorepo already has them. This repository lists them as devDependencies so `tsc` and Jest can load the published source entrypoints in a fresh checkout. They are not peer dependencies of this module.

## What this checkout runs

`devDependencies` pin `@open-mercato/{core,shared,ui,events,queue,telemetry,ai-assistant,search}` to `0.12.0`. Until that version is on npm, `npm run install:ci` builds the pinned `main` commit and unpacks the packages. Re-run `npm run typecheck` and `npm test` after bumping the pin.
