# Open Mercato compatibility

This package supports **Open Mercato `0.12` and later only**. `0.11` and `0.10` are not supported.

| Line | Where it lives | Result |
|---|---|---|
| `0.10.1` | npm `latest` | Not supported. |
| `0.11.1-develop.9457.1.7c6230e651` | npm `develop` dist-tag | Not supported. |
| `0.12.0` | `open-mercato/open-mercato` `main` at `f6a30d7adb5fc999d7eb45984d89d4c7b77cce7d`. Not published to npm. | Dev dependency used by `npm test` and `npm run typecheck`. |

`peerDependencies` for `@open-mercato/*` are `>=0.12.0-0`.

## Why the dev dependency is a vendored tarball

npm has no `0.12` release. The `develop` tag is still `0.11.1-develop.*`. `0.12.0` exists on the Open Mercato `main` branch and is not installable from the registry. A git install of that monorepo fails because the packages depend on each other with `workspace:*`.

`vendor/open-mercato/` holds the `0.12.0` packages built from `f6a30d7`, with `workspace:*` rewritten to `0.12.0`. `package.json` `overrides` point every `@open-mercato/*` package in that closure at those tarballs, so `npm ci` does not fall back to a published `0.11` package.

When npm publishes `0.12`, replace the file dependencies with the published versions and delete the tarballs.

## Contracts checked on `0.12.0`

| Contract | `0.12.0` |
|---|---|
| Deal–person links | `customer_deal_people` (`deal_id`, `person_entity_id`, `is_primary`) |
| Deals | `customer_deals`, default `status` `open`. Closed statuses include `win`, `won`, `lost`, `loose`, `closed`. |
| Deal companies and stage history | `customer_deal_companies`, `customer_deal_stage_transitions` |
| Person–company links | `customer_person_company_links` |
| Deal events | `customers.deal.created`, `customers.deal.updated`, `customers.deal.won`, `customers.deal.lost`. There is no `customers.deal.stage_changed`. |
| Commands | `customers.deals.create`, `customers.todos.create`, `customers.interactions.create`, `customers.activities.create`, `customers.comments.create`, `customers.people.create`, `customers.tags.assign` |
| Canonical writes | Notes and tasks use `customers.interactions.create`. `customers.activities.create` is a deprecated adapter onto interactions. `customers.comments.create` writes `customer_comments`. |
| Task assignee | `customers.todos.create` still maps `createdByUserId` to `authorUserId` and does not set `ownerUserId`. Assignment uses `customers.interactions.create` with `ownerUserId`. |
| CRM tabs | `detail:customers.person:tabs`, `detail:customers.company:tabs`, `detail:customers.deal:tabs` |
| UI | The primitives this module imports are present under `@open-mercato/ui/primitives`, including `HelpTip` and `DataTable.titleHelp`. |
| AI | `@open-mercato/ai-assistant` still exports `AiAgentDefinition` with `uiParts?: string[]` and `lib/model-factory`. Mutation tools still use `loadBeforeRecord`. |

## Other peer ranges

| Peer | This package | Notes |
|---|---|---|
| `zod` | `>=4.0.0` | Open Mercato `0.12.0` depends on `zod` `^4.6.6`. |
| `@tanstack/react-table` | `>=8.0.0` | Screens import `LegacyColumnDef` from `@tanstack/react-table/legacy`. |
| `next` | `>=15.0.0` | The canvas uses `next/dynamic` only. |
| `ai` | `>=6.0.0` (optional) | The host installs `ai` `^7`. |
| `awilix` | `>=12.0.0` | The host installs `^13`. |
| `lucide-react` | `>=0.400.0` | Satisfied by the host's `^1.34.0`. |
| `@mikro-orm/*` | `>=7.1.0` | Entities use `@mikro-orm/decorators/legacy`. Open Mercato `0.12.0` depends on `^7.1.14`. |

`overrides.kysely` stays at `0.29.9` so MikroORM and the top-level package share one `Kysely` type.

`@open-mercato/shared` and `@open-mercato/ui` still import `tailwind-merge`, `clsx`, `class-variance-authority`, and Radix packages without listing all of them as their own dependencies. This repository keeps those as devDependencies so `tsc` and Jest can load the packages.

## What this checkout runs

`devDependencies` install `@open-mercato/{core,shared,ui,events,queue,telemetry,ai-assistant,search}` `0.12.0` from `vendor/open-mercato/`. Re-run `npm run typecheck` and `npm test` after replacing those tarballs.
