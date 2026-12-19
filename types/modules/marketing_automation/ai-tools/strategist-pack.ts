import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingGrowthRecommendation } from "../data/entities.js";
import { listQuizzes, upsertQuizDraft } from "../lib/quizzes.js";
import { loadLoyaltyBundle, customerLoyaltySummary } from "../lib/loyalty.js";
import { listGrowthSignals, runGrowthScan, actOnSignal, planForSignal } from "../lib/growth.js";
import { loadFatiguePolicy, toEnginePolicy, fatigueReport } from "../lib/fatigue.js";
import { requireToolScope } from "./types.js";
import type { MarketingAiToolDefinition } from "./types.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export const marketingStrategistAiTools: MarketingAiToolDefinition[] = [
    {
        name: 'marketing_automation.quizzes.list',
        description: 'Lists zero-party quizzes, popup modes and status. Read-only.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const rows = await listQuizzes(em, scope);
            return { items: rows.map((row) => ({ id: row.id, title: row.title, slug: row.slug, status: row.status, presentation: row.presentation })) };
        },
    },
    {
        name: 'marketing_automation.quizzes.draft',
        description: 'Creates or updates a quiz draft. Never publishes.',
        inputSchema: z.object({ title: z.string().min(1), slug: z.string().min(1), presentation: z.enum(['inline', 'lp', 'popup', 'slide_in']).optional() }),
        requiredFeatures: ['marketing_automation.forms.manage'],
        isMutation: true,
        async loadBeforeRecord() { return null; },
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const typed = input as {
                title: string;
                slug: string;
                presentation?: 'inline' | 'lp' | 'popup' | 'slide_in';
            };
            const row = await upsertQuizDraft(em, scope, { ...typed, status: 'draft' });
            const reviewUrl = `/backend/marketing/quizzes/${row.id}`;
            context.uiParts?.enqueue({ componentId: 'marketing_automation:form-preview-card', payload: { name: row.title, reviewUrl, doubleOptIn: true } });
            return { id: row.id, status: row.status, reviewUrl };
        },
    },
    {
        name: 'marketing_automation.crm_fields.list',
        description: 'Lists active CRM custom field definitions for quiz mapping. Read-only.',
        inputSchema: z.object({ entityId: z.enum(['customers:person', 'customers:company']).optional() }),
        requiredFeatures: ['marketing_automation.forms.manage'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const entityId = (input as {
                entityId?: 'customers:person' | 'customers:company';
            }).entityId ?? 'customers:person';
            try {
                const { loadScopedActiveCustomFieldDefs } = await import("@open-mercato/core/modules/entities/lib/custom-entity-privacy");
                const defs = await loadScopedActiveCustomFieldDefs(em, entityId, scope);
                return { fields: [...defs.values()].map((def) => ({ key: def.key, kind: def.kind })) };
            }
            catch {
                return { fields: [] };
            }
        },
    },
    {
        name: 'marketing_automation.loyalty.get_config',
        description: 'Reads loyalty earn rules, rewards and VIP tiers. Read-only.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.loyalty.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return loadLoyaltyBundle(em, scope);
        },
    },
    {
        name: 'marketing_automation.loyalty.draft_config',
        description: 'Saves a loyalty configuration draft. Does not activate payouts.',
        inputSchema: z.object({ status: z.enum(['draft', 'paused']).optional(), gracePeriodDays: z.number().int().optional() }),
        requiredFeatures: ['marketing_automation.loyalty.manage'],
        isMutation: true,
        async loadBeforeRecord() { return null; },
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const bundle = await loadLoyaltyBundle(em, scope);
            const typed = input as {
                status?: 'draft' | 'paused';
                gracePeriodDays?: number;
            };
            if (typed.status)
                bundle.config.status = typed.status;
            if (typed.gracePeriodDays != null)
                bundle.config.gracePeriodDays = typed.gracePeriodDays;
            await em.flush();
            return { id: bundle.config.id, status: bundle.config.status, reviewUrl: '/backend/marketing/loyalty' };
        },
    },
    {
        name: 'marketing_automation.loyalty.get_customer_summary',
        description: 'Reads one customer loyalty balance, VIP tier and referral code. Read-only.',
        inputSchema: z.object({ personId: z.string().uuid() }),
        requiredFeatures: ['marketing_automation.loyalty.view'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return customerLoyaltySummary(em, scope, (input as {
                personId: string;
            }).personId);
        },
    },
    {
        name: 'marketing_automation.loyalty.propose_adjustment',
        description: 'Proposes a points adjustment for a human to confirm. Does not change the ledger.',
        inputSchema: z.object({ personId: z.string().uuid(), delta: z.number().int(), reason: z.string().min(5) }),
        requiredFeatures: ['marketing_automation.loyalty.adjust'],
        async handler(input, context) {
            const typed = input as {
                personId: string;
                delta: number;
                reason: string;
            };
            return {
                proposal: typed,
                reviewUrl: `/backend/marketing/customers/${typed.personId}`,
                requiresHumanConfirmation: true,
            };
        },
    },
    {
        name: 'marketing_automation.growth.list_signals',
        description: 'Lists detected growth anomalies and opportunities. Read-only.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.growth.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return listGrowthSignals(em, scope);
        },
    },
    {
        name: 'marketing_automation.growth.scan_now',
        description: 'Runs the anomaly detector. Read-only with respect to campaigns.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.growth.manage'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return runGrowthScan(em, scope, new Date(), context.container);
        },
    },
    {
        name: 'marketing_automation.growth.propose_plan',
        description: 'Builds a HITL growth plan card and a Markdown fallback. Never publishes.',
        inputSchema: z.object({ signalId: z.string().uuid() }),
        requiredFeatures: ['marketing_automation.growth.view'],
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const row = await findOneWithDecryption(em, MarketingGrowthRecommendation, { id: (input as {
                    signalId: string;
                }).signalId, ...scope }, undefined, scope);
            if (!row)
                return { error: 'not_found' };
            const plan = planForSignal(row);
            context.uiParts?.enqueue({ componentId: 'marketing_automation:growth_plan', payload: plan });
            return plan;
        },
    },
    {
        name: 'marketing_automation.growth.apply_plan_drafts',
        description: 'Creates unpublished drafts from a growth plan. Never publishes or sends.',
        inputSchema: z.object({ signalId: z.string().uuid() }),
        requiredFeatures: ['marketing_automation.growth.manage'],
        isMutation: true,
        async loadBeforeRecord() { return null; },
        async handler(input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return actOnSignal(em, scope, (input as {
                signalId: string;
            }).signalId, 'create_drafts', new Date());
        },
    },
    {
        name: 'marketing_automation.fatigue.get_policy',
        description: 'Reads Fatigue Cap 2.0 limits and the last 7 days of deferrals. Read-only.',
        inputSchema: z.object({}),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            return { policy: toEnginePolicy(await loadFatiguePolicy(em, scope)), report: await fatigueReport(em, scope, new Date()) };
        },
    },
    {
        name: 'marketing_automation.fatigue.propose_policy',
        description: 'Proposes Fatigue Cap 2.0 changes for a human to save in Settings.',
        inputSchema: z.object({ max24h: z.number().int().optional(), max7d: z.number().int().optional() }),
        requiredFeatures: ['marketing_automation.settings.manage'],
        async handler(input) {
            return { proposal: input, reviewUrl: '/backend/marketing/settings', requiresHumanConfirmation: true };
        },
    },
];
