import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { requireToolScope } from "./types.js";
import type { MarketingAiToolDefinition } from "./types.js";
import { loadHealthReport } from "../lib/health.js";
import { listDeadLetters } from "../lib/dead-letter.js";
import { idempotencyStats } from "../lib/idempotency.js";
import { listEspWebhookLogs } from "../lib/esp-webhook-log.js";
import { loadRevenueWaterfall } from "../lib/revenue-waterfall.js";
import { listTemplateRevisions } from "../lib/template-revisions.js";
import { diffTemplateSnapshots } from "../lib/engine/template-diff.js";
export const marketingV110AiTools: MarketingAiToolDefinition[] = [
    {
        name: 'marketing_automation.get_production_readiness',
        description: 'Returns the 0-100 production readiness score, five area statuses, queue mode and available fix actions.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.operations.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const report = await loadHealthReport(em, context.container, scope);
            context.uiParts?.enqueue({ componentId: 'marketing_automation:readiness_report', payload: { ...report, reviewUrl: '/backend/marketing/readiness' } });
            return report;
        },
    },
    {
        name: 'marketing_automation.propose_health_fix',
        description: 'Proposes an idempotent production-readiness fix. A person must confirm; the assistant never changes consent policy or schedules alone.',
        inputSchema: z.object({ action: z.enum(['enable_strict_pke_defaults', 'reregister_schedules', 'test_queue_ping']) }),
        requiredFeatures: ['marketing_automation.health.fix'],
        isMutation: true,
        async loadBeforeRecord() { return null; },
        async handler(input, context) {
            const typed = input as {
                action: string;
            };
            context.uiParts?.enqueue({ componentId: 'marketing_automation:readiness_report', payload: { proposal: typed, reviewUrl: '/backend/marketing/readiness', hitl: true } });
            return { status: 'awaiting_human_confirmation', ...typed, reviewUrl: '/backend/marketing/readiness' };
        },
    },
    {
        name: 'marketing_automation.list_dlq_entries',
        description: 'Lists redacted dead-letter jobs grouped by error code, with envelope TTL. Never returns raw PII.',
        inputSchema: z.object({ errorCode: z.string().optional() }),
        requiredFeatures: ['marketing_automation.operations.view'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const items = await listDeadLetters(em, scope, { errorCode: (input as {
                    errorCode?: string;
                }).errorCode });
            context.uiParts?.enqueue({ componentId: 'marketing_automation:dlq_diagnosis', payload: { items, reviewUrl: '/backend/marketing/operations' } });
            return { items };
        },
    },
    {
        name: 'marketing_automation.propose_dlq_replay',
        description: 'Proposes a DLQ replay with a recommended rate limit. Execution happens only after a person clicks Replay.',
        inputSchema: z.object({ ids: z.array(z.string().uuid()).min(1) }),
        requiredFeatures: ['marketing_automation.operations.replay'],
        isMutation: true,
        async loadBeforeRecord() { return null; },
        async handler(input, context) {
            const typed = input as {
                ids: string[];
            };
            context.uiParts?.enqueue({ componentId: 'marketing_automation:dlq_diagnosis', payload: { proposal: typed, reviewUrl: '/backend/marketing/operations', hitl: true } });
            return { status: 'awaiting_human_confirmation', ...typed, reviewUrl: '/backend/marketing/operations' };
        },
    },
    {
        name: 'marketing_automation.get_idempotency_stats',
        description: 'Returns blocked duplicate counts for 24h and 7d plus recent skipped events.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.operations.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return idempotencyStats(em, scope);
        },
    },
    {
        name: 'marketing_automation.list_esp_webhooks',
        description: 'Lists recent ESP webhook diagnostics with HMAC status and raw error codes.',
        inputSchema: z.object({ provider: z.string().optional() }),
        requiredFeatures: ['marketing_automation.operations.view'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return listEspWebhookLogs(em, scope, { provider: (input as {
                    provider?: string;
                }).provider });
        },
    },
    {
        name: 'marketing_automation.get_revenue_waterfall',
        description: 'Returns gross to cancellations to returns to credit memos to true net paid, including estimated FX share.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.analytics.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return loadRevenueWaterfall(em, context.container, scope);
        },
    },
    {
        name: 'marketing_automation.get_progress_jobs',
        description: 'Returns active and recent ProgressService jobs for large segments, broadcasts and DLQ replay.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(_input, context) {
            try {
                const progress = context.container.resolve<{
                    getActiveJobs?: (ctx: unknown) => Promise<unknown>;
                    getRecentlyCompletedJobs?: (ctx: unknown) => Promise<unknown>;
                }>('progressService');
                const scope = requireToolScope(context);
                const [active, recent] = await Promise.all([
                    progress.getActiveJobs?.({ tenantId: scope.tenantId, organizationId: scope.organizationId }) ?? [],
                    progress.getRecentlyCompletedJobs?.({ tenantId: scope.tenantId, organizationId: scope.organizationId }) ?? [],
                ]);
                return { active, recent };
            }
            catch {
                return { active: [], recent: [], unavailable: true };
            }
        },
    },
    {
        name: 'marketing_automation.list_template_revisions',
        description: 'Lists immutable Email Studio or form revisions and how many active runs are pinned to each.',
        inputSchema: z.object({ templateId: z.string().uuid(), templateKind: z.enum(['email', 'form']).optional() }),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const typed = input as {
                templateId: string;
                templateKind?: 'email' | 'form';
            };
            return { items: await listTemplateRevisions(em, scope, typed.templateId, typed.templateKind ?? 'email') };
        },
    },
    {
        name: 'marketing_automation.propose_template_rollback',
        description: 'Proposes restoring a template revision as a new version. A person must confirm; the assistant never rolls back alone.',
        inputSchema: z.object({ templateId: z.string().uuid(), versionId: z.string().uuid() }),
        requiredFeatures: ['marketing_automation.templates.rollback'],
        isMutation: true,
        async loadBeforeRecord() { return null; },
        async handler(input, context) {
            const typed = input as {
                templateId: string;
                versionId: string;
            };
            context.uiParts?.enqueue({
                componentId: 'marketing_automation:template_diff_proposal',
                payload: { ...typed, changes: diffTemplateSnapshots({}, {}), reviewUrl: `/backend/marketing/email-templates/${typed.templateId}`, hitl: true },
            });
            return { status: 'awaiting_human_confirmation', ...typed };
        },
    },
];
