import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { MarketingCampaign, MarketingCampaignRevision, MarketingCampaignTrigger } from "./data/entities.js";
import { listStepDefinitions } from "./lib/engine/steps.js";
import { EVENT_TRIGGER_CATALOG, SWEEP_SOURCE_CATALOG } from "./lib/engine/triggers.js";
import { previewCampaignForSubject } from "./lib/dispatcher.js";
import { saveGraphSchema, validateCampaignGraph } from "./lib/validators.js";
type ToolContext = {
    tenantId?: string | null;
    organizationId?: string | null;
    userId?: string | null;
    container: {
        resolve: <T = unknown>(name: string) => T;
    };
};
function requireToolScope(ctx: ToolContext): {
    tenantId: string;
    organizationId: string;
} {
    if (!ctx.tenantId || !ctx.organizationId) {
        throw new Error('Marketing automation tools require both tenantId and organizationId scope');
    }
    return { tenantId: ctx.tenantId, organizationId: ctx.organizationId };
}
/**
 * Propose-only AI authoring tools for `marketing_automation`.
 *
 * Spec invariants:
 * - NO tool may publish/enable or delete a campaign (human `campaigns.publish` only).
 * - Every graph save passes through `validateCampaignGraph` and returns stable error codes.
 * - Every call requires both `tenantId` and `organizationId`.
 */
export const aiTools = [
    {
        name: 'marketing_automation.describe_building_blocks',
        displayName: 'Describe marketing building blocks',
        description: 'Return available event triggers, scheduled sweep sources, and step definitions for authoring campaigns.',
        inputSchema: z.object({}).passthrough(),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        tags: ['read', 'marketing_automation'],
        handler: async (_input: Record<string, unknown>, ctx: ToolContext) => {
            requireToolScope(ctx);
            return {
                triggers: EVENT_TRIGGER_CATALOG,
                sweepSources: SWEEP_SOURCE_CATALOG,
                steps: listStepDefinitions(),
            };
        },
    },
    {
        name: 'marketing_automation.list_campaigns',
        displayName: 'List marketing campaigns',
        description: 'List marketing automation campaigns in the current tenant and organization.',
        inputSchema: z.object({ limit: z.number().int().min(1).max(100).optional() }).passthrough(),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        tags: ['read', 'marketing_automation'],
        handler: async (input: {
            limit?: number;
        }, ctx: ToolContext) => {
            const scope = requireToolScope(ctx);
            const em = ctx.container.resolve<EntityManager>('em');
            const items = await em.find(MarketingCampaign, { tenantId: scope.tenantId, organizationId: scope.organizationId, deletedAt: null }, { orderBy: { updatedAt: 'DESC' }, limit: input.limit ?? 50 });
            return {
                items: items.map((c) => ({
                    id: c.id,
                    name: c.name,
                    description: c.description,
                    isEnabled: c.isEnabled,
                    updatedAt: c.updatedAt.toISOString(),
                })),
            };
        },
    },
    {
        name: 'marketing_automation.draft_campaign_graph',
        displayName: 'Save draft marketing campaign graph',
        description: 'Create or update a DRAFT marketing campaign graph (never publishes/enables). Runs full save-time validation and returns stable error codes on invalid graphs.',
        inputSchema: saveGraphSchema.extend({ campaignId: z.string().uuid().optional() }),
        requiredFeatures: ['marketing_automation.campaigns.manage'],
        tags: ['write', 'marketing_automation'],
        handler: async (rawInput: Record<string, unknown>, ctx: ToolContext) => {
            const scope = requireToolScope(ctx);
            const parsed = saveGraphSchema.extend({ campaignId: z.string().uuid().optional() }).parse(rawInput);
            const issues = validateCampaignGraph({
                triggers: parsed.triggers,
                steps: parsed.definition.steps,
                reentryPolicy: parsed.definition.reentryPolicy,
                reentryCooldownDays: parsed.definition.reentryCooldownDays,
            });
            if (issues.length > 0) {
                return { ok: false, issues };
            }
            const em = ctx.container.resolve<EntityManager>('em');
            const now = new Date();
            let campaign = parsed.campaignId
                ? await em.findOne(MarketingCampaign, {
                    id: parsed.campaignId,
                    tenantId: scope.tenantId,
                    organizationId: scope.organizationId,
                    deletedAt: null,
                })
                : null;
            if (!campaign) {
                campaign = em.create(MarketingCampaign, {
                    tenantId: scope.tenantId,
                    organizationId: scope.organizationId,
                    name: parsed.name,
                    description: parsed.description ?? null,
                    isEnabled: false,
                    definition: parsed.definition as unknown as Record<string, unknown>,
                    createdAt: now,
                    updatedAt: now,
                });
                em.persist(campaign);
                await em.flush();
            }
            else {
                campaign.name = parsed.name;
                campaign.description = parsed.description ?? null;
                campaign.definition = parsed.definition as unknown as Record<string, unknown>;
                campaign.updatedAt = now;
            }
            const existingTriggers = await em.find(MarketingCampaignTrigger, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                campaignId: campaign.id,
            });
            for (const t of existingTriggers)
                em.remove(t);
            for (const t of parsed.triggers) {
                em.persist(em.create(MarketingCampaignTrigger, {
                    tenantId: scope.tenantId,
                    organizationId: scope.organizationId,
                    campaignId: campaign.id,
                    kind: t.kind,
                    eventId: t.kind === 'event' ? t.eventId : null,
                    scheduleValue: t.kind === 'schedule' ? t.scheduleValue : null,
                    sweepSource: t.kind === 'schedule' ? t.sweepSource : null,
                    sweepParams: t.kind === 'schedule' ? (t.sweepParams ?? null) : null,
                    reentryAfterDays: t.reentryAfterDays ?? null,
                    createdAt: now,
                    updatedAt: now,
                }));
            }
            const latestRev = await em.findOne(MarketingCampaignRevision, { tenantId: scope.tenantId, organizationId: scope.organizationId, campaignId: campaign.id }, { orderBy: { version: 'DESC' } });
            em.persist(em.create(MarketingCampaignRevision, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                campaignId: campaign.id,
                version: (latestRev?.version ?? 0) + 1,
                name: campaign.name,
                definition: campaign.definition,
                triggers: parsed.triggers,
                actorId: ctx.userId ?? 'ai-agent',
                note: parsed.note ?? 'Drafted by AI authoring tool',
                createdAt: now,
            }));
            await em.flush();
            return { ok: true, campaignId: campaign.id, isEnabled: campaign.isEnabled };
        },
    },
    {
        name: 'marketing_automation.preview_journey',
        displayName: 'Preview marketing journey for a customer',
        description: 'Simulate a campaign journey for one customer using the real executor with zero side effects.',
        inputSchema: z.object({
            campaignId: z.string().uuid(),
            subjectEntityId: z.string().uuid(),
        }),
        requiredFeatures: ['marketing_automation.test_dispatch'],
        tags: ['read', 'marketing_automation'],
        handler: async (input: {
            campaignId: string;
            subjectEntityId: string;
        }, ctx: ToolContext) => {
            const scope = requireToolScope(ctx);
            const em = ctx.container.resolve<EntityManager>('em');
            const campaign = await em.findOne(MarketingCampaign, {
                id: input.campaignId,
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                deletedAt: null,
            });
            if (!campaign)
                return { ok: false, error: 'Campaign not found' };
            const result = await previewCampaignForSubject(em, scope, campaign, input.subjectEntityId);
            return { ok: true, ...result };
        },
    },
];
export default aiTools;
