/** @type {import('dependency-cruiser').IConfiguration} */

// lib/engine stays free of React, the ORM, the DI container and this module's
// entities. The sequencing rules are only unit-testable while that holds.
const engine = {
  path: '^src/modules/marketing_automation/lib/engine/',
  pathNot: '\\.(test|spec)\\.ts$',
}

module.exports = {
  forbidden: [
    {
      name: 'engine-no-react',
      severity: 'error',
      comment: 'lib/engine must not import React, Next, or icon packages.',
      from: engine,
      to: { path: '(^|/)react($|/)|lucide-react|(^|/)next($|/)' },
    },
    {
      name: 'engine-no-orm',
      severity: 'error',
      comment: 'lib/engine must not import MikroORM or this module\'s entities.',
      from: engine,
      to: { path: '@mikro-orm/|/data/entities' },
    },
    {
      name: 'engine-no-container',
      severity: 'error',
      comment: 'lib/engine must not import the DI container or telemetry reporting.',
      from: engine,
      to: { path: '(^|/)awilix($|/)|@open-mercato/telemetry' },
    },
    {
      name: 'client-ui-no-encryption',
      severity: 'error',
      comment: 'Client UI must not import email-lookup or Open Mercato encryption helpers; those pull node:async_hooks into the Turbopack client bundle.',
      from: {
        path: '^src/modules/marketing_automation/(backend|components|widgets|frontend)/|\\.client\\.(ts|tsx)$',
      },
      to: {
        path: 'lib/email-lookup|@open-mercato/shared/lib/encryption',
      },
    },
    {
      name: 'client-csv-plan-no-encryption',
      severity: 'error',
      comment: 'CSV import planning is imported by the lists client page and must stay free of encryption and node: builtins.',
      from: { path: '^src/modules/marketing_automation/lib/lists/import-plan\\.ts$' },
      to: { path: 'lib/email-lookup|@open-mercato/shared/lib/encryption|(^|/)node:' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '\\.(test|spec)\\.tsx?$' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'types', 'default'],
    },
  },
}
