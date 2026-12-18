# Open Mercato compatibility

This package is a standalone module. Its peer range is the versions whose public API the source actually imports. It was checked against the newest **published** Open Mercato line, not against an unpublished git checkout.

| Line | Where it lives | Result |
|---|---|---|
| `0.10.1` | npm `latest` (also the newest stable tag) | Does not provide APIs this module imports. |
| `0.11.0` | Not published. | No package to install. |
| `0.11.1-develop.9457.1.7c6230e651` | npm `develop` dist-tag at the time of this audit | Dev dependency used by `npm test` and `npm run typecheck`. Imports resolve and the unit suite passes. |
| `0.12.0` | `open-mercato/open-mercato` `main` (`package.json` version). Not on npm. | Not installed here. Treat it as unverified until a release is published. |

`peerDependencies` for `@open-mercato/*` are `>=0.11.1-0`. That range matches the `0.11.1-develop.*` snapshots, a future stable `0.11.1`, and stable `0.12.0`. It does not match `0.10.1`.

## Why `0.10.1` is not enough

These specifiers are imported by this module and are absent from the `0.10.1` packages:

| Import | Used by | Present in `0.11.1-develop.9457` |
|---|---|---|
| `@open-mercato/shared/modules/privacy` | `privacy.ts`, `lib/privacy.ts` (GDPR handler) | `dist/modules/privacy.js` |
| `@open-mercato/shared/lib/di/process-registrar` | `di.ts` (`defineProcessDiRegistrar`) | `dist/lib/di/process-registrar.js` |
| `@open-mercato/ui/backend/HelpTip` | campaign results and customer profile pages | `dist/backend/HelpTip.js` |

`DataTable` on both `0.10.1` and `0.11.1-develop` has `titleHelp` only on the newer package (`0.10.1` has neither `titleHelp` nor a table-level `description`). The inbound-requests screen used to pass `description` to `DataTable`. That prop is not on `DataTableProps`, so it never rendered. The filtered hook name is now part of the table `title`, which both lines render.

Audience evaluation calls `@open-mercato/core/modules/business_rules/lib/expression-evaluator`. That path exists on `0.10.1` and on the develop snapshot. The unit tests exercise it through the develop build.

## Other peer ranges

Aligned with what Open Mercato `0.10.1` / `0.11.1-develop` actually install, where this module's previous range was wrong:

| Peer | This package | Notes |
|---|---|---|
| `zod` | `>=4.0.0` | `setup.ts` and its test call `z.uuid()`, which is Zod 4. `>=3.23.0` accepted an install that cannot parse those schemas. Open Mercato depends on `zod` `^4.6.6`. |
| `@tanstack/react-table` | `>=8.0.0` | Screens import `LegacyColumnDef` from `@tanstack/react-table/legacy`. Open Mercato `0.10.1` installs table `^9.2.3`, which provides that entry. |
| `next` | `>=15.0.0` | The host app at Open Mercato `0.10.1` is `next@16.4.5`. The canvas uses `next/dynamic` only. |
| `ai` | `>=6.0.0` (optional) | This module dynamically loads `generateText`. The host installs `ai` `^7`. |
| `awilix` | `>=12.0.0` | The host installs `^13`. |
| `lucide-react` | `>=0.400.0` | Satisfied by the host's `^1.34.0` (semver `1.x` is greater than `0.400.0`). |
| `@mikro-orm/*` | `>=7.1.0` | Host and this package use `^7.1.14`. Entities use `@mikro-orm/decorators/legacy`. |

`npm run typecheck` follows those packages' TypeScript sources. MikroORM nests its own `kysely`, and a second copy makes `Kysely` from `@mikro-orm/sql` incompatible with `Kysely` from the top-level package (`#private` differs). `overrides.kysely` pins every copy to `0.29.9`, which is the version `@mikro-orm/sql@7.2` ships. The two `*.pg.test.ts` files import that same package and skip unless `OM_MARKETING_AUTOMATION_PG_URL` is set.

## Undeclared imports in the published Open Mercato packages

`@open-mercato/shared@0.11.1-develop` imports `tailwind-merge` and `clsx` from `lib/utils` without listing them in its own `dependencies`. `@open-mercato/ui` imports `class-variance-authority` and Radix packages the same way. A host app created from the monorepo already has them. This repository lists them as devDependencies so `tsc` and Jest can load the published source entrypoints in a fresh checkout. They are not peer dependencies of this module.

## What this checkout runs

`devDependencies` pin `@open-mercato/{core,shared,ui,events,queue,telemetry,ai-assistant,search}` to `0.11.1-develop.9457.1.7c6230e651`. That is a moving develop line. Bump the pin when a newer snapshot (or a stable `0.11` / `0.12`) is what a host should install, and re-run `npm run typecheck` and `npm test`.
