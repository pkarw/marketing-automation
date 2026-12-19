import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { invoiceGuardStatus } from "../lib/invoice-guard.js";
import { banditPerformance } from "../lib/bandit.js";
import { previewErpBlock } from "../lib/erp-preload.js";
import { warmupDashboard } from "../lib/warmup.js";
import { loadSunsetPolicy, previewSunsetImpact } from "../lib/sunset.js";
import { listAdSyncConnections, listAdSyncRules } from "../lib/ad-sync.js";
import { findCampaignTemplate } from "../lib/templates.js";
import { requireToolScope } from "./types.js";
import { executeAiToolCommand } from "./command.js";
import type { MarketingAiToolDefinition } from "./types.js";
export const marketingV090AiTools: MarketingAiToolDefinition[] = [
    {
        name: 'marketing_automation.get_overdue_invoice_guard_status',
        description: 'Reads Overdue Invoice Guard configuration, last sweep time and how many customers are currently held. Read-only.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return invoiceGuardStatus(em, scope);
        },
    },
    {
        name: 'marketing_automation.configure_overdue_invoice_guard',
        description: 'Proposes Overdue Invoice Guard threshold changes and returns the resulting configuration for a person to review.',
        inputSchema: z.object({
            enabled: z.boolean().optional(),
            graceDays: z.number().int().min(0).max(90).optional(),
            minAmount: z.number().min(0).optional(),
        }),
        requiredFeatures: ['marketing_automation.settings.manage'],
        isMutation: true,
        async loadBeforeRecord() { return null; },
        async handler(input, context) {
            const scope = requireToolScope(context);
            await executeAiToolCommand(context, 'marketing_automation.invoice_guard.upsert', input as Record<string, unknown>);
            const em = context.container.resolve<EntityManager>('em');
            return invoiceGuardStatus(em, scope);
        },
    },
    {
        name: 'marketing_automation.create_b2b_journey_from_template',
        description: 'Creates a draft B2B journey from quote follow-up, soft dunning or recurring renewal. Never publishes.',
        inputSchema: z.object({ template: z.enum(['quote_followup', 'soft_dunning', 'recurring_renewal']) }),
        requiredFeatures: ['marketing_automation.campaigns.manage'],
        isMutation: true,
        async loadBeforeRecord() { return null; },
        async handler(input, context) {
            const typed = input as {
                template: 'quote_followup' | 'soft_dunning' | 'recurring_renewal';
            };
            const id = typed.template === 'quote_followup' ? 'b2b_quote_followup' : typed.template === 'soft_dunning' ? 'soft_invoice_dunning' : 'recurring_order_renewal';
            const template = findCampaignTemplate(id);
            if (!template)
                return { error: 'missing_template' };
            const created = await executeAiToolCommand<{
                id: string;
            }>(context, 'marketing_automation.campaigns.create', {
                name: template.document.name,
                description: template.document.description,
                origin: 'ai',
            });
            await executeAiToolCommand(context, 'marketing_automation.campaigns.save_graph', {
                id: created.id,
                name: template.document.name,
                description: template.document.description ?? null,
                triggers: template.document.triggers,
                definition: template.document.definition,
            });
            const reviewUrl = `/backend/marketing/campaigns/${created.id}`;
            context.uiParts?.enqueue({ componentId: 'marketing_automation:campaign-preview-card', payload: { name: template.document.name, reviewUrl } });
            return { id: created.id, status: 'draft', reviewUrl };
        },
    },
    {
        name: 'marketing_automation.get_bandit_performance',
        description: 'Reads Thompson Sampling weights, the 10% exploration floor, net revenue per variant and estimated lift. Read-only.',
        inputSchema: z.object({ campaignId: z.string().uuid() }),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const result = await banditPerformance(em, scope, (input as {
                campaignId: string;
            }).campaignId);
            context.uiParts?.enqueue({ componentId: 'marketing_automation:bandit_report', payload: result });
            return { ...result, markdown: `Bandit report for ${(input as {
                    campaignId: string;
                }).campaignId}` };
        },
    },
    {
        name: 'marketing_automation.propose_bandit_winner_lock',
        description: 'Prepares a recommendation to lock a bandit winner. A person with publish permission must confirm in the campaign results screen.',
        inputSchema: z.object({ campaignId: z.string().uuid(), stepId: z.string().min(1), winner: z.string().min(1) }),
        requiredFeatures: ['marketing_automation.campaigns.manage'],
        isMutation: true,
        async loadBeforeRecord() { return null; },
        async handler(input, context) {
            const typed = input as {
                campaignId: string;
                stepId: string;
                winner: string;
            };
            context.uiParts?.enqueue({
                componentId: 'marketing_automation:bandit_report',
                payload: { ...typed, requiresConfirmation: true, reviewUrl: `/backend/marketing/campaigns/${typed.campaignId}/results` },
            });
            return { ...typed, status: 'awaiting_human_confirmation', markdown: `Lock ${typed.winner} only after a person confirms.` };
        },
    },
    {
        name: 'marketing_automation.preview_live_erp_block',
        description: 'Renders a Live ERP Data block preview for a sample or live customer. Read-only.',
        inputSchema: z.object({
            kind: z.enum(['erp_quote_summary', 'erp_invoice_status', 'erp_shipment_tracking', 'erp_recurring_order', 'erp_catalog_live_sku']),
            customerId: z.string().uuid().optional(),
            simulator: z.enum(['sample', 'fallback', 'live']).optional(),
        }),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return previewErpBlock(em, scope, input as {
                kind: string;
                customerId?: string;
                simulator?: 'sample' | 'fallback' | 'live';
            });
        },
    },
    {
        name: 'marketing_automation.get_deliverability_warmup_status',
        description: 'Reads domain warmup progress, today\'s cap, bounce and spam rates, and safety-brake status. Read-only.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return warmupDashboard(em, scope, new Date());
        },
    },
    {
        name: 'marketing_automation.draft_warmup_or_sunset_plan',
        description: 'Creates a draft warmup plan or sunset dry-run. A person must activate it from Deliverability.',
        inputSchema: z.object({
            kind: z.enum(['warmup', 'sunset']),
            communicationChannelId: z.string().uuid().optional(),
        }),
        requiredFeatures: ['marketing_automation.settings.manage'],
        isMutation: true,
        async loadBeforeRecord() { return null; },
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const typed = input as {
                kind: 'warmup' | 'sunset';
                communicationChannelId?: string;
            };
            if (typed.kind === 'warmup' && typed.communicationChannelId) {
                const plan = await executeAiToolCommand<{
                    id: string;
                    status: string;
                }>(context, 'marketing_automation.deliverability.create_warmup', {
                    communicationChannelId: typed.communicationChannelId,
                    channelLabel: typed.communicationChannelId,
                });
                context.uiParts?.enqueue({ componentId: 'marketing_automation:deliverability_plan', payload: { kind: 'warmup', id: plan.id, status: plan.status, reviewUrl: '/backend/marketing/deliverability' } });
                return { id: plan.id, status: 'draft', reviewUrl: '/backend/marketing/deliverability' };
            }
            const policy = await loadSunsetPolicy(em, scope);
            const preview = await previewSunsetImpact(em, scope, new Date());
            context.uiParts?.enqueue({ componentId: 'marketing_automation:deliverability_plan', payload: { kind: 'sunset', preview, reviewUrl: '/backend/marketing/deliverability' } });
            return { policyId: policy.id, preview, status: 'draft' };
        },
    },
    {
        name: 'marketing_automation.generate_gdpr_audit_pack',
        description: 'Generates a GDPR/PKE proof pack for one contact or the organization. Requires privacy audit permission and is logged.',
        inputSchema: z.object({
            scopeKind: z.enum(['subject', 'tenant']),
            subjectEntityId: z.string().uuid().optional(),
            format: z.enum(['zip', 'pdf']).optional(),
        }),
        requiredFeatures: ['marketing_automation.privacy.audit'],
        async handler(input, context) {
            const typed = input as {
                scopeKind: 'subject' | 'tenant';
                subjectEntityId?: string;
                format?: 'zip' | 'pdf';
            };
            return executeAiToolCommand(context, 'marketing_automation.privacy.export', {
                scopeKind: typed.scopeKind,
                subjectEntityId: typed.subjectEntityId ?? null,
                format: typed.format ?? 'zip',
            });
        },
    },
    {
        name: 'marketing_automation.list_ad_sync_pipelines',
        description: 'Lists Meta, Google, LinkedIn and webhook connection status, draft or active delta-sync rules and last match rates. Read-only.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.ads.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return {
                connections: await listAdSyncConnections(em, scope),
                rules: (await listAdSyncRules(em, scope)).map((rule) => ({ id: rule.id, platform: rule.platform, status: rule.status, mode: rule.mode })),
            };
        },
    },
    {
        name: 'marketing_automation.propose_ad_sync_rule',
        description: 'Creates an inactive paid-audience sync proposal with the ads-consent funnel. A person must activate sync from the Ad audiences screen.',
        inputSchema: z.object({
            segmentId: z.string().uuid(),
            platform: z.enum(['meta', 'google', 'linkedin', 'webhook']),
            mode: z.enum(['include', 'suppress']),
        }),
        requiredFeatures: ['marketing_automation.ads.manage'],
        isMutation: true,
        async loadBeforeRecord() { return null; },
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const typed = input as {
                segmentId: string;
                platform: 'meta' | 'google' | 'linkedin' | 'webhook';
                mode: 'include' | 'suppress';
            };
            const rule = await executeAiToolCommand<{
                id: string;
                status: string;
                funnel: unknown;
            }>(context, 'marketing_automation.ad_sync.create_rule', typed);
            const preview = { funnel: rule.funnel };
            context.uiParts?.enqueue({
                componentId: 'marketing_automation:ad_sync_proposal',
                payload: { id: rule.id, ...typed, funnel: preview?.funnel ?? null, reviewUrl: '/backend/marketing/ad-sync' },
            });
            return { id: rule.id, status: 'draft', funnel: preview?.funnel ?? null, markdown: 'Ad sync stays inactive until a person activates it.' };
        },
    },
];
