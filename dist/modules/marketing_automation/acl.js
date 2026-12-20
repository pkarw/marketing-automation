/**
 * Feature flags for the marketing_automation module.
 *
 * `publish` and `test_dispatch` are deliberately separate from `manage`: flipping a
 * campaign live and test-firing one are the two acts that send real messages to real
 * customers, which is a different trust level from drafting a campaign.
 */
export const features = [
    { id: 'marketing_automation.campaigns.view', title: 'View campaigns', module: 'marketing_automation' },
    {
        id: 'marketing_automation.campaigns.manage',
        title: 'Manage campaigns',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.view'],
    },
    {
        id: 'marketing_automation.campaigns.publish',
        title: 'Enable or disable campaigns',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.manage'],
    },
    {
        id: 'marketing_automation.test_dispatch',
        title: 'Test-fire a campaign (sends real messages)',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.manage'],
    },
    {
        /**
         * Recording a consent decision a customer relayed to a person.
         *
         * Its own grant on purpose: whoever answers the phone must be able to honour "take me off the list" without
         * also being able to author campaigns that message everybody, and an author has no particular business
         * editing consent. It depends on being able to SEE the customer's marketing record, because acting on a
         * screen you cannot open is not a workflow.
         */
        id: 'marketing_automation.consent.manage',
        title: 'Record a customer consent decision on their behalf',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.runs.view'],
    },
    {
        id: 'marketing_automation.runs.view',
        title: 'View campaign runs',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.view'],
    },
    {
        id: 'marketing_automation.analytics.view',
        title: 'View marketing analytics, holdout lift, cohorts and prediction',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.view'],
    },
    {
        id: 'marketing_automation.holdout.manage',
        title: 'Create, edit and close holdout experiments',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.analytics.view'],
    },
    {
        id: 'marketing_automation.campaigns.approve',
        title: 'Approve or request changes on campaign revisions',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.view'],
    },
    {
        id: 'marketing_automation.brands.manage',
        title: 'Map sales channels to brand kits and sender profiles',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.manage'],
    },
    {
        id: 'marketing_automation.forms.manage',
        title: 'Manage quizzes, popups and CRM field mapping',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.view'],
    },
    {
        id: 'marketing_automation.loyalty.view',
        title: 'View loyalty, VIP tiers and referral reports',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.view'],
    },
    {
        id: 'marketing_automation.loyalty.manage',
        title: 'Manage loyalty rules, VIP tiers and Referral 2.0',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.loyalty.view'],
    },
    {
        id: 'marketing_automation.loyalty.adjust',
        title: 'Adjust a customer loyalty balance with a reason',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.loyalty.view'],
    },
    {
        id: 'marketing_automation.growth.view',
        title: 'View AI Growth Briefings',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.view'],
    },
    {
        id: 'marketing_automation.growth.manage',
        title: 'Scan, snooze and draft from AI Growth Briefings',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.growth.view'],
    },
    {
        id: 'marketing_automation.settings.manage',
        title: 'Configure Frequency Governance and Fatigue Cap',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.manage'],
    },
    {
        id: 'marketing_automation.privacy.audit',
        title: 'Generate GDPR and PKE audit packs',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.view'],
    },
    {
        id: 'marketing_automation.ads.view',
        title: 'View paid ad audience sync',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.view'],
    },
    {
        id: 'marketing_automation.ads.manage',
        title: 'Connect ad accounts and manage audience sync rules',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.ads.view'],
    },
    {
        id: 'marketing_automation.integrations.view',
        title: 'View channel providers, ecosystem connectors, analytics bridges and UTM settings',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.view'],
    },
    {
        id: 'marketing_automation.integrations.manage',
        title: 'Configure channel providers, connectors, UTM rules and analytics bridges',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.integrations.view'],
    },
    {
        id: 'marketing_automation.operations.view',
        title: 'View operations, dead-letter queue, idempotency and ESP webhook diagnostics',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.view'],
    },
    {
        id: 'marketing_automation.operations.manage',
        title: 'Override AIMD throughput limits and record SLA snapshots',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.operations.view'],
    },
    {
        id: 'marketing_automation.operations.replay',
        title: 'Replay or dismiss dead-letter jobs and re-verify ESP webhooks',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.operations.view'],
    },
    {
        id: 'marketing_automation.health.fix',
        title: 'Run production readiness fixes and the setup wizard',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.operations.view'],
    },
    {
        id: 'marketing_automation.templates.rollback',
        title: 'Restore an email template or form revision as a new version',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.manage'],
    },
    {
        id: 'marketing_automation.migrations.view',
        title: 'View Migration Studio, dry-run summaries and conflict reports',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.view'],
    },
    {
        id: 'marketing_automation.migrations.execute',
        title: 'Configure a migration source, run dry-run or import, and erase the source API key',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.migrations.view'],
    },
    {
        id: 'marketing_automation.migrations.rollback',
        title: 'Roll back records created by a migration run',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.migrations.execute'],
    },
    {
        id: 'marketing_automation.journeys.versioning',
        title: 'Review journey revisions, visual diffs, shadow-run and the persona simulator',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.view'],
    },
    {
        id: 'marketing_automation.journeys.canary',
        title: 'Change canary weights, promote a journey version and roll back immediately',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.journeys.versioning'],
    },
    {
        id: 'marketing_automation.deliverability.pools.manage',
        title: 'Create sender pools, assign sales channels and configure BIMI, Postmaster and SNDS',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.view'],
    },
    {
        id: 'marketing_automation.deliverability.circuit_breaker.resume',
        title: 'Resume a paused sender pool after circuit-breaker review',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.deliverability.pools.manage'],
    },
    {
        id: 'marketing_automation.compliance.view',
        title: 'View the enterprise compliance and encryption readiness center',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.view'],
    },
    {
        id: 'marketing_automation.compliance.export',
        title: 'Export a signed compliance readiness report',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.compliance.view'],
    },
    {
        id: 'marketing_automation.pii.view',
        title: 'View unmasked emails and phones in shadow-run logs and migration conflicts',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.view'],
    },
    {
        id: 'marketing_automation.extensions.view',
        title: 'View registered SDK extensions and missing-extension diagnostics',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.view'],
    },
    { id: 'portal.marketing.preferences.view', title: 'View marketing preferences in the portal', module: 'marketing_automation' },
    {
        id: 'portal.marketing.preferences.manage',
        title: 'Update marketing preferences in the portal',
        module: 'marketing_automation',
        dependsOn: ['portal.marketing.preferences.view'],
    },
    { id: 'portal.marketing.loyalty.view', title: 'View loyalty in the portal', module: 'marketing_automation' },
    {
        id: 'portal.marketing.loyalty.redeem',
        title: 'Redeem loyalty rewards in the portal',
        module: 'marketing_automation',
        dependsOn: ['portal.marketing.loyalty.view'],
    },
    {
        id: 'marketing_automation.playbooks.view',
        title: 'View the industry playbook and blueprint gallery',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.view'],
    },
    {
        id: 'marketing_automation.playbooks.install',
        title: 'Install playbooks and import PII-free blueprints as drafts',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.playbooks.view'],
    },
    {
        id: 'marketing_automation.playbooks.uninstall',
        title: 'Uninstall a playbook pack without touching protected resources',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.playbooks.install'],
    },
    {
        id: 'marketing_automation.blueprints.export',
        title: 'Export a PII-free blueprint JSON',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.playbooks.view'],
    },
    {
        id: 'marketing_automation.developers.view',
        title: 'View OpenAPI 3.1 contracts and the webhook catalog',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.campaigns.view'],
    },
    {
        id: 'marketing_automation.webhooks.test',
        title: 'Send a signed test webhook from the playground',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.developers.view'],
    },
    {
        id: 'marketing_automation.webhooks.manage',
        title: 'Configure outbound webhook endpoints and rotate HMAC secrets',
        module: 'marketing_automation',
        dependsOn: ['marketing_automation.webhooks.test'],
    },
    { id: 'portal.marketing.messages.view', title: 'View portal marketing messages', module: 'marketing_automation' },
    {
        id: 'portal.marketing.messages.manage',
        title: 'Record portal marketing message events',
        module: 'marketing_automation',
        dependsOn: ['portal.marketing.messages.view'],
    },
];
export default features;
