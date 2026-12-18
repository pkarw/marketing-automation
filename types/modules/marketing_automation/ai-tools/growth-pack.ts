import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import { MarketingForm, MarketingStaticList } from "../data/entities.js";
import { buildCampaignCommandContext } from "../lib/command-context.js";
import { planCsvImport } from "../lib/lists/import-plan.js";
import { resolvePauseOnOpenDeal } from "../lib/deal-guard-policy.js";
import { requireToolScope } from "./types.js";
import type { MarketingAiToolDefinition } from "./types.js";
const scopeInput = z.object({});
export const marketingGrowthAiTools: MarketingAiToolDefinition[] = [
    {
        name: 'marketing_automation.list_forms',
        description: 'Lists marketing forms in this organization. Read-only. Does not publish.',
        inputSchema: scopeInput,
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const rows = await em.find(MarketingForm, scope, { limit: 50 });
            return { items: rows.map((row) => ({ id: row.id, title: row.title, slug: row.slug, status: row.status })) };
        },
    },
    {
        name: 'marketing_automation.create_form_draft',
        description: 'Creates a draft form. A person must publish it.',
        inputSchema: z.object({ title: z.string().min(1), slug: z.string().min(1) }),
        requiredFeatures: ['marketing_automation.campaigns.manage'],
        isMutation: true,
        async handler(input, context) {
            const scope = requireToolScope(context);
            const commandBus = context.container.resolve<CommandBus>('commandBus');
            const typed = input as {
                title: string;
                slug: string;
            };
            const { result } = await commandBus.execute<Record<string, unknown>, {
                id: string;
            }>('marketing_automation.forms.create', { input: { ...typed, ...scope, origin: 'ai' }, ctx: buildCampaignCommandContext(context.container, scope) });
            return { id: result.id, status: 'draft', reviewUrl: `/backend/marketing/forms/${result.id}` };
        },
    },
    {
        name: 'marketing_automation.update_form_draft',
        description: 'Updates a draft form. Does not publish.',
        inputSchema: z.object({ id: z.string().uuid(), title: z.string().optional(), thankYouMessage: z.string().optional() }),
        requiredFeatures: ['marketing_automation.campaigns.manage'],
        isMutation: true,
        async loadBeforeRecord(input, context) {
            const scope = requireToolScope(context);
            const id = (input as {
                id: string;
            }).id;
            const em = context.container.resolve<EntityManager>('em');
            const row = await em.findOne(MarketingForm, { id, ...scope });
            if (!row)
                return null;
            return {
                recordId: row.id,
                entityType: 'marketing_automation.form',
                recordVersion: row.updatedAt.toISOString(),
                before: { title: row.title, status: row.status },
            };
        },
        async handler(input, context) {
            const scope = requireToolScope(context);
            const commandBus = context.container.resolve<CommandBus>('commandBus');
            await commandBus.execute('marketing_automation.forms.update', {
                input: { ...(input as object), ...scope },
                ctx: buildCampaignCommandContext(context.container, scope),
            });
            return { updated: true, reviewUrl: `/backend/marketing/forms/${(input as {
                    id: string;
                }).id}` };
        },
    },
    {
        name: 'marketing_automation.list_static_lists',
        description: 'Lists static lists. Read-only.',
        inputSchema: scopeInput,
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const em = context.container.resolve<EntityManager>('em');
            const rows = await em.find(MarketingStaticList, { ...scope, deletedAt: null }, { limit: 50 });
            return { items: rows.map((row) => ({ id: row.id, name: row.name, memberCount: row.memberCount })) };
        },
    },
    {
        name: 'marketing_automation.create_static_list',
        description: 'Creates an empty static list. Does not import contacts.',
        inputSchema: z.object({ name: z.string().min(1) }),
        requiredFeatures: ['marketing_automation.campaigns.manage'],
        isMutation: true,
        async handler(input, context) {
            const scope = requireToolScope(context);
            const commandBus = context.container.resolve<CommandBus>('commandBus');
            const typed = input as {
                name: string;
            };
            const { result } = await commandBus.execute<Record<string, unknown>, {
                id: string;
            }>('marketing_automation.lists.create', { input: { name: typed.name, ...scope, origin: 'ai' }, ctx: buildCampaignCommandContext(context.container, scope) });
            return { id: result.id, reviewUrl: `/backend/marketing/lists/${result.id}` };
        },
    },
    {
        name: 'marketing_automation.preview_csv_import',
        description: 'Previews a CSV import. Does not write consent or members.',
        inputSchema: z.object({ csv: z.string().min(1) }),
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(input) {
            const plan = planCsvImport((input as {
                csv: string;
            }).csv);
            return { totalRows: plan.rows.length, errors: plan.errors, preview: plan.rows.slice(0, 5) };
        },
    },
    {
        name: 'marketing_automation.get_crm_engagement',
        description: 'Reads marketing engagement for a CRM person, company or deal. Read-only.',
        inputSchema: z.object({ entityType: z.enum(['person', 'company', 'deal']), entityId: z.string().uuid() }),
        requiredFeatures: ['marketing_automation.runs.view'],
        async handler(input) {
            const typed = input as {
                entityType: string;
                entityId: string;
            };
            return { entityType: typed.entityType, entityId: typed.entityId, note: 'Use GET /api/marketing_automation/crm/engagement for the full summary.' };
        },
    },
    {
        name: 'marketing_automation.get_smart_guard_settings',
        description: 'Reads whether promotional sends pause for an open deal. Read-only.',
        inputSchema: scopeInput,
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler(_input, context) {
            const scope = requireToolScope(context);
            const pauseOnOpenDeal = await resolvePauseOnOpenDeal(context.container, scope, undefined);
            return { pauseOnOpenDeal };
        },
    },
    {
        name: 'marketing_automation.get_deliverability_health',
        description: 'Reads deliverability webhook configuration status. Read-only.',
        inputSchema: scopeInput,
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler() {
            return {
                providers: ['resend', 'postmark', 'ses'].map((provider) => ({
                    provider,
                    secretConfigured: Boolean(process.env[`OM_MARKETING_ESP_${provider.toUpperCase()}_SECRET`]),
                })),
            };
        },
    },
    {
        name: 'marketing_automation.list_suppressions',
        description: 'Lists suppression reasons without raw addresses. Read-only.',
        inputSchema: scopeInput,
        requiredFeatures: ['marketing_automation.campaigns.view'],
        async handler() {
            return { items: [] as Array<{
                    reason: string;
                }> };
        },
    },
];
