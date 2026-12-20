import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { requireToolScope } from "./types.js";
import type { MarketingAiToolDefinition } from "./types.js";
import { listMigrationRuns } from "../lib/migration-studio.js";
import { diffJourneyVersions, listJourneyVersions, listShadowEntries, runPersonaSimulator } from "../lib/journey-versions.js";
import { listSenderPools } from "../lib/sender-pools.js";
import { loadComplianceReadiness } from "../lib/compliance-readiness.js";
export const marketingV120AiTools: MarketingAiToolDefinition[] = [
    {
        name: 'marketing_automation.migrations.preview_dry_run',
        description: 'Reads Migration Studio history and the latest dry-run summary. Never starts an import.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.migrations.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const runs = await listMigrationRuns(em, scope);
            context.uiParts?.enqueue({ componentId: 'marketing_automation:migration_dry_run', payload: { ...runs, reviewUrl: '/backend/marketing/migrations' } });
            return runs;
        },
    },
    {
        name: 'marketing_automation.migrations.explain_conflicts',
        description: 'Explains migration conflict policy and the rule that unsubscribed status is never overwritten.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.migrations.view'],
        async handler() {
            return {
                recommended: 'merge_empty',
                neverOverwriteUnsubscribed: true,
                consentStates: ['subscribed', 'unsubscribed', 'unrecorded'],
            };
        },
    },
    {
        name: 'marketing_automation.migrations.prepare_rollback_plan',
        description: 'Prepares a rollback plan for a migration run. A person must confirm rollback in the UI.',
        inputSchema: z.object({ id: z.string().uuid() }),
        requiredFeatures: ['marketing_automation.migrations.rollback'],
        isMutation: true,
        async loadBeforeRecord() { return null; },
        async handler(input, context) {
            const typed = input as {
                id: string;
            };
            context.uiParts?.enqueue({ componentId: 'marketing_automation:migration_dry_run', payload: { proposal: typed, reviewUrl: '/backend/marketing/migrations', hitl: true } });
            return { status: 'awaiting_human_confirmation', ...typed, protectedSuppressions: true, reviewUrl: '/backend/marketing/migrations' };
        },
    },
    {
        name: 'marketing_automation.journeys.diff_versions',
        description: 'Returns a human journey diff between two revisions without raw JSON.',
        inputSchema: z.object({ campaignId: z.string().uuid(), fromId: z.string().uuid(), toId: z.string().uuid() }),
        requiredFeatures: ['marketing_automation.journeys.versioning'],
        async handler(input, context) {
            const typed = input as {
                campaignId: string;
                fromId: string;
                toId: string;
            };
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return diffJourneyVersions(em, scope, typed.campaignId, typed.fromId, typed.toId);
        },
    },
    {
        name: 'marketing_automation.journeys.run_persona_simulator',
        description: 'Runs one or all six synthetic personas against the shared journey gates.',
        inputSchema: z.object({ ids: z.array(z.enum(['vip_dst', 'overdue_invoice', 'suppressed', 'holdout', 'out_of_stock', 'fatigue_cap'])).optional() }),
        requiredFeatures: ['marketing_automation.journeys.versioning'],
        async handler(input, context) {
            const typed = input as {
                ids?: Array<'vip_dst' | 'overdue_invoice' | 'suppressed' | 'holdout' | 'out_of_stock' | 'fatigue_cap'>;
            };
            const items = runPersonaSimulator(typed.ids);
            context.uiParts?.enqueue({ componentId: 'marketing_automation:persona_simulation', payload: { items, reviewUrl: '/backend/marketing/campaigns' } });
            return { items };
        },
    },
    {
        name: 'marketing_automation.journeys.summarize_shadow_run',
        description: 'Aggregates shadow-run decisions without writing send metrics or fatigue.',
        inputSchema: z.object({ campaignId: z.string().uuid() }),
        requiredFeatures: ['marketing_automation.journeys.versioning'],
        async handler(input, context) {
            const typed = input as {
                campaignId: string;
            };
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return listShadowEntries(em, scope, typed.campaignId, false);
        },
    },
    {
        name: 'marketing_automation.journeys.propose_canary_step',
        description: 'Proposes the next canary step. Changing weights requires a person in the UI.',
        inputSchema: z.object({ campaignId: z.string().uuid() }),
        requiredFeatures: ['marketing_automation.journeys.canary'],
        isMutation: true,
        async loadBeforeRecord() { return null; },
        async handler(input, context) {
            const typed = input as {
                campaignId: string;
            };
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const versions = await listJourneyVersions(em, scope, typed.campaignId);
            context.uiParts?.enqueue({ componentId: 'marketing_automation:persona_simulation', payload: { versions, hitl: true, reviewUrl: `/backend/marketing/campaigns/${typed.campaignId}` } });
            return { status: 'awaiting_human_confirmation', next: 25, versions };
        },
    },
    {
        name: 'marketing_automation.deliverability.inspect_pools',
        description: 'Returns sender-pool routing, BIMI/VMC status and cached Postmaster/SNDS reputation.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return listSenderPools(em, scope);
        },
    },
    {
        name: 'marketing_automation.deliverability.diagnose_circuit_breaker',
        description: 'Diagnoses a tripped sender pool with SMTP explanations and zero recipient PII.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const pools = await listSenderPools(em, scope);
            context.uiParts?.enqueue({ componentId: 'marketing_automation:circuit_breaker_incident', payload: { ...pools, reviewUrl: '/backend/marketing/deliverability' } });
            return pools;
        },
    },
    {
        name: 'marketing_automation.deliverability.prepare_pool_resume',
        description: 'Prepares the resume checklist. Resuming a pool requires a person in the UI.',
        inputSchema: z.object({ id: z.string().uuid() }),
        requiredFeatures: ['marketing_automation.deliverability.circuit_breaker.resume'],
        isMutation: true,
        async loadBeforeRecord() { return null; },
        async handler(input, context) {
            const typed = input as {
                id: string;
            };
            context.uiParts?.enqueue({ componentId: 'marketing_automation:circuit_breaker_incident', payload: { proposal: typed, hitl: true, reviewUrl: '/backend/marketing/deliverability' } });
            return { status: 'awaiting_human_confirmation', ...typed };
        },
    },
    {
        name: 'marketing_automation.compliance.get_readiness_summary',
        description: 'Reads the five enterprise compliance gates, including optional enterprise modules.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.compliance.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const report = await loadComplianceReadiness(em, context.container, scope);
            context.uiParts?.enqueue({ componentId: 'marketing_automation:compliance_readiness', payload: { ...report, reviewUrl: '/backend/marketing/compliance' } });
            return report;
        },
    },
    {
        name: 'marketing_automation.compliance.prepare_audit_export',
        description: 'Prepares a 0-PII audit export. Generating the file requires a person in the UI.',
        inputSchema: z.object({ format: z.enum(['json', 'pdf']).optional() }),
        requiredFeatures: ['marketing_automation.compliance.export'],
        isMutation: true,
        async loadBeforeRecord() { return null; },
        async handler(input, context) {
            const typed = input as {
                format?: 'json' | 'pdf';
            };
            context.uiParts?.enqueue({ componentId: 'marketing_automation:compliance_readiness', payload: { proposal: typed, hitl: true, reviewUrl: '/backend/marketing/compliance' } });
            return { status: 'awaiting_human_confirmation', format: typed.format ?? 'json', pii: 0 };
        },
    },
];
