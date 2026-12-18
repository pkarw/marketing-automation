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
