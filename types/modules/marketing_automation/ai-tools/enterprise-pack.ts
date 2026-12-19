import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingHoldoutGroup, MarketingCampaignApproval } from "../data/entities.js";
import { loadIncrementalLift } from "../lib/analytics/lift.js";
import { loadCohortRetention } from "../lib/analytics/cohort-read.js";
import { loadPredictiveSummary } from "../lib/analytics/predictive-read.js";
import { loadExplainableSto } from "../lib/analytics/sto.js";
import { listBrandMappings } from "../lib/brands.js";
import { buildCampaignPreflight, submitForReview } from "../lib/approvals.js";
import { MarketingCampaign } from "../data/entities.js";
import { clampHoldoutPercent } from "../lib/engine/holdout.js";
import { requireToolScope } from "./types.js";
import type { MarketingAiToolDefinition } from "./types.js";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export const marketingEnterpriseAiTools: MarketingAiToolDefinition[] = [
    {
        name: 'marketing_automation.create_holdout_draft',
        description: 'Creates a holdout experiment draft. Activation stays a human action in the UI.',
        inputSchema: z.object({
            name: z.string().min(1),
            holdoutPercent: z.number().min(5).max(20).optional(),
            salesChannelId: z.string().uuid().nullable().optional(),
        }),
        requiredFeatures: ['marketing_automation.holdout.manage'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const typed = input as {
                name: string;
                holdoutPercent?: number;
                salesChannelId?: string | null;
            };
            const row = em.create(MarketingHoldoutGroup, {
                ...scope,
                name: typed.name,
                scope: 'global',
                holdoutPercent: clampHoldoutPercent(typed.holdoutPercent ?? 10),
                salesChannelId: typed.salesChannelId ?? null,
                status: 'draft',
                createdBy: context.userId,
            });
            em.persist(row);
            await em.flush();
            const reviewUrl = '/backend/marketing/experiments';
            context.uiParts?.enqueue({ componentId: 'marketing_automation:holdout_lift', payload: { holdoutId: row.id, reviewUrl, draft: true } });
            return { id: row.id, status: row.status, reviewUrl };
        },
    },
    {
        name: 'marketing_automation.get_holdout_lift',
        description: 'Reads incremental lift for a holdout experiment. Read-only.',
        inputSchema: z.object({ holdoutId: z.string().uuid(), stream: z.enum(['orders', 'deals']).optional() }),
        requiredFeatures: ['marketing_automation.analytics.view'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const typed = input as {
                holdoutId: string;
                stream?: 'orders' | 'deals';
            };
            const report = await loadIncrementalLift(em, scope, typed.holdoutId, { stream: typed.stream ?? 'orders' });
            context.uiParts?.enqueue({ componentId: 'marketing_automation:holdout_lift', payload: report });
            return report;
        },
    },
    {
        name: 'marketing_automation.get_cohort_retention',
        description: 'Reads the 30/60/90/180 day cohort retention matrix. Read-only.',
        inputSchema: z.object({
            groupBy: z.enum(['month', 'source', 'campaign', 'channel']).optional(),
            salesChannelId: z.string().optional(),
        }),
        requiredFeatures: ['marketing_automation.analytics.view'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const typed = input as {
                groupBy?: 'month' | 'source' | 'campaign' | 'channel';
                salesChannelId?: string;
            };
            return loadCohortRetention(em, scope, typed);
        },
    },
    {
        name: 'marketing_automation.get_predictive_summary',
        description: 'Reads churn, LTV and next-order summaries, or collecting-data when the sample is thin. Read-only.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.analytics.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return loadPredictiveSummary(em, scope);
        },
    },
    {
        name: 'marketing_automation.create_predictive_segment',
        description: 'Creates a draft segment for a predictive audience. Does not publish anything.',
        inputSchema: z.object({ name: z.string().min(1), salesChannelId: z.string().uuid().optional() }),
        requiredFeatures: ['marketing_automation.campaigns.manage'],
        async handler(input, context) {
            const typed = input as {
                name: string;
            };
            context.uiParts?.enqueue({
                componentId: 'marketing_automation:segment-preview-card',
                payload: { name: typed.name, reviewUrl: '/backend/marketing/segments' },
            });
            return { name: typed.name, reviewUrl: '/backend/marketing/segments', draft: true };
        },
    },
    {
        name: 'marketing_automation.get_sto_explanation',
        description: 'Explains send-time optimisation for a contact or the organisation, including filtered Apple MPP opens. Read-only.',
        inputSchema: z.object({ subjectEntityId: z.string().uuid().optional(), campaignId: z.string().uuid().optional() }),
        requiredFeatures: ['marketing_automation.analytics.view'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return loadExplainableSto(em, scope, input as {
                subjectEntityId?: string;
                campaignId?: string;
            });
        },
    },
    {
        name: 'marketing_automation.run_preflight_guardrails',
        description: 'Runs pre-flight guardrails for a campaign draft. Read-only.',
        inputSchema: z.object({ campaignId: z.string().uuid() }),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const campaign = await findOneWithDecryption(em, MarketingCampaign, { id: (input as {
                    campaignId: string;
                }).campaignId, ...scope, deletedAt: null }, undefined, scope);
            if (!campaign)
                return { error: 'not_found' };
            return buildCampaignPreflight(em, scope, campaign, new Date());
        },
    },
    {
        name: 'marketing_automation.submit_for_review',
        description: 'Submits a draft for review. Never approves or publishes.',
        inputSchema: z.object({ resourceType: z.enum(['campaign', 'form']), resourceId: z.string().uuid(), comment: z.string().optional() }),
        requiredFeatures: ['marketing_automation.campaigns.manage'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const typed = input as {
                resourceType: 'campaign' | 'form';
                resourceId: string;
                comment?: string;
            };
            if (!context.userId)
                return { error: 'user_required' };
            const approval = await submitForReview(em, scope, {
                resourceType: typed.resourceType,
                resourceId: typed.resourceId,
                submittedBy: context.userId,
                comment: typed.comment,
                now: new Date(),
            });
            const reviewUrl = `/backend/marketing/approvals/${approval.id}`;
            context.uiParts?.enqueue({ componentId: 'marketing_automation:approval_review', payload: { id: approval.id, reviewUrl, status: approval.status } });
            return { id: approval.id, status: approval.status, reviewUrl };
        },
    },
    {
        name: 'marketing_automation.get_approval_status',
        description: 'Reads approval status and the review queue. Read-only. Cannot approve or publish.',
        inputSchema: z.object({ approvalId: z.string().uuid().optional() }),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const typed = input as {
                approvalId?: string;
            };
            if (typed.approvalId) {
                return findOneWithDecryption(em, MarketingCampaignApproval, { id: typed.approvalId, ...scope }, undefined, scope);
            }
            const rows = await findWithDecryption(em, MarketingCampaignApproval, { ...scope, status: 'in_review' }, { limit: 50 }, scope);
            return { pending: rows.map((row) => ({ id: row.id, resourceId: row.resourceId, status: row.status })) };
        },
    },
    {
        name: 'marketing_automation.list_brands',
        description: 'Lists sales channels with brand kit mapping. Read-only.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return listBrandMappings(em, scope);
        },
    },
];
