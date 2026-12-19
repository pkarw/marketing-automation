import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import { MarketingBrandKit, MarketingCampaign, MarketingEmailTemplate } from "../data/entities.js";
import { DEFAULT_BRAND_KIT, brandKitSchema, emailDocumentSchema } from "../lib/email/schema.js";
import { compileEmailDocument, resolveDocumentLocale } from "../lib/email/compile-document.js";
import { buildCampaignCommandContext } from "../lib/command-context.js";
import { requireToolScope } from "./types.js";
import type { MarketingAiToolBeforeRecord, MarketingAiToolDefinition } from "./types.js";
import { enqueuePreview, markdownFallback } from "../lib/ai/enqueue-preview.js";
import { diffNamedFields } from "../lib/ai/preview-diff.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
/**
 * Studio tools. Drafts only: nothing here enables a campaign or schedules a broadcast.
 * Scheduling is `broadcasts.schedule` and it is not in this pack.
 */
const summary = (entityType: 'campaign' | 'broadcast' | 'email_template', entityId: string, text: string, highlights: string[], warnings: string[] = [], revisionId?: string | null) => ({
    entityType,
    entityId,
    ...(revisionId ? { revisionId } : {}),
    status: 'draft' as const,
    summary: text,
    highlights,
    warnings,
    reviewUrl: entityType === 'email_template'
        ? `/backend/marketing/email-templates/${entityId}?review=ai`
        : `/backend/marketing/campaigns/${entityId}?review=ai${revisionId ? `&revisionId=${revisionId}` : ''}`,
});
const getBrandKit: MarketingAiToolDefinition = {
    name: 'marketing_automation.get_brand_kit',
    displayName: 'Get brand kit',
    description: 'Reads the brand kit for this organization: colors, type, button style and footer. Read-only. Returns the defaults when nothing has been saved.',
    inputSchema: z.object({}),
    requiredFeatures: ['marketing_automation.campaigns.view'],
    tags: ['marketing'],
    async handler(_input, context) {
        const scope = requireToolScope(context);
        const em = context.container.resolve<EntityManager>('em');
        const row = await findOneWithDecryption(em, MarketingBrandKit, scope, undefined, scope);
        const parsed = brandKitSchema.safeParse(row?.kit);
        return { kit: parsed.success ? parsed.data : DEFAULT_BRAND_KIT, saved: Boolean(row) };
    },
};
const upsertBrandKit: MarketingAiToolDefinition = {
    name: 'marketing_automation.upsert_brand_kit',
    displayName: 'Update brand kit',
    description: 'Saves the organization brand kit. Does not publish a campaign or send email. The kit is colors, type, buttons and footer only.',
    inputSchema: z.object({ kit: z.unknown() }),
    requiredFeatures: ['marketing_automation.campaigns.manage'],
    tags: ['marketing'],
    isMutation: true,
    async loadBeforeRecord(input, context): Promise<MarketingAiToolBeforeRecord | null> {
        const scope = requireToolScope(context);
        const em = context.container.resolve<EntityManager>('em');
        const row = await findOneWithDecryption(em, MarketingBrandKit, scope, undefined, scope);
        return {
            recordId: row?.id ?? `${scope.tenantId}:${scope.organizationId}`,
            entityType: 'marketing_automation.brand_kit',
            recordVersion: row?.updatedAt.toISOString() ?? null,
            before: row ? { kit: row.kit } : {},
            after: { kit: (input as {
                    kit: unknown;
                }).kit },
        };
    },
    async handler(input, context) {
        const scope = requireToolScope(context);
        const commandBus = context.container.resolve<CommandBus>('commandBus');
        const { result } = await commandBus.execute<{
            kit: unknown;
            tenantId: string;
            organizationId: string;
        }, {
            id: string;
        }>('marketing_automation.brand_kit.upsert', { input: { kit: (input as {
                    kit: unknown;
                }).kit, ...scope }, ctx: buildCampaignCommandContext(context.container, scope) });
        return summary('campaign', result?.id ?? scope.organizationId, 'Saved the brand kit draft values.', ['Colors, type and footer were updated.', 'No email was sent.']);
    },
};
const compileDocument: MarketingAiToolDefinition = {
    name: 'marketing_automation.compile_email_document',
    displayName: 'Compile an email document',
    description: 'Validates an EmailDocumentV1 and compiles it to HTML. Read-only: it does not save or send. Warnings name dropped URLs and a missing unsubscribe link.',
    inputSchema: z.object({ document: z.unknown(), locale: z.string().max(20).optional() }),
    requiredFeatures: ['marketing_automation.campaigns.view'],
    tags: ['marketing'],
    async handler(input, context) {
        requireToolScope(context);
        const typed = input as {
            document: unknown;
            locale?: string;
        };
        const document = emailDocumentSchema.safeParse(typed.document);
        if (!document.success) {
            return { ok: false, warnings: document.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`), html: null };
        }
        const resolved = resolveDocumentLocale({ document: document.data, customerLocale: typed.locale ?? null });
        const compiled = compileEmailDocument({
            document: document.data,
            sections: resolved.sections,
            bodyHtml: resolved.bodyHtml,
            preheader: resolved.preheader,
        });
        return { ok: true, html: compiled.html, warnings: compiled.warnings, subject: resolved.subject ?? null };
    },
};
const createBroadcast: MarketingAiToolDefinition = {
    name: 'marketing_automation.create_broadcast',
    displayName: 'Create a broadcast draft',
    description: 'Creates a broadcast as a disabled draft. It does not schedule or send. A person schedules it from the broadcast screen.',
    inputSchema: z.object({
        name: z.string().min(1).max(200),
        definition: z.unknown().optional(),
        broadcastConfig: z.unknown().optional(),
    }),
    requiredFeatures: ['marketing_automation.campaigns.manage'],
    tags: ['marketing'],
    isMutation: true,
    async handler(input, context) {
        const scope = requireToolScope(context);
        const commandBus = context.container.resolve<CommandBus>('commandBus');
        const typed = input as {
            name: string;
            definition?: unknown;
            broadcastConfig?: unknown;
        };
        const { result } = await commandBus.execute<Record<string, unknown>, {
            id: string;
        }>('marketing_automation.broadcasts.create', { input: { ...typed, ...scope, origin: 'ai' }, ctx: buildCampaignCommandContext(context.container, scope) });
        const id = result?.id ?? '';
        const reviewUrl = `/backend/marketing/broadcasts/${id}`;
        enqueuePreview(context, 'marketing_automation:broadcast-preview-card', {
            broadcastId: id,
            name: typed.name,
            subject: typed.name,
            estimatedAudience: 0,
            recipientCount: 0,
            reviewUrl,
        });
        return { ...summary('broadcast', id, `Created broadcast draft “${typed.name}”. It is not scheduled.`, ['Status is draft.', 'Scheduling is a separate human step.']), markdown: markdownFallback(typed.name, reviewUrl, ['Broadcast draft saved.']) };
    },
};
const updateBroadcast: MarketingAiToolDefinition = {
    name: 'marketing_automation.update_broadcast',
    displayName: 'Update a broadcast draft',
    description: 'Updates a broadcast that is still a draft. Refuses a broadcast that is already enabled. Cannot schedule or send.',
    inputSchema: z.object({
        id: z.string().uuid(),
        name: z.string().min(1).max(200).optional(),
        definition: z.unknown().optional(),
        broadcastConfig: z.unknown().optional(),
    }),
    requiredFeatures: ['marketing_automation.campaigns.manage'],
    tags: ['marketing'],
    isMutation: true,
    async loadBeforeRecord(input, context): Promise<MarketingAiToolBeforeRecord | null> {
        const scope = requireToolScope(context);
        const typed = input as {
            id: string;
        };
        const em = context.container.resolve<EntityManager>('em');
        const row = await findOneWithDecryption(em, MarketingCampaign, { id: typed.id, ...scope, deletedAt: null }, undefined, scope);
        if (!row)
            return null;
        return {
            recordId: row.id,
            entityType: 'marketing_automation.broadcast',
            recordVersion: row.updatedAt.toISOString(),
            before: { name: row.name, definition: row.definition, broadcastConfig: row.broadcastConfig ?? null, isEnabled: row.isEnabled },
        };
    },
    async handler(input, context) {
        const scope = requireToolScope(context);
        const commandBus = context.container.resolve<CommandBus>('commandBus');
        const typed = input as {
            id: string;
            name?: string;
            definition?: unknown;
            broadcastConfig?: unknown;
        };
        const before = await findOneWithDecryption(context.container.resolve<EntityManager>('em'), MarketingCampaign, { id: typed.id, ...scope, deletedAt: null }, undefined, scope);
        const { result } = await commandBus.execute<Record<string, unknown>, {
            id: string;
        }>('marketing_automation.broadcasts.update', { input: { ...typed, ...scope, origin: 'ai' }, ctx: buildCampaignCommandContext(context.container, scope) });
        const reviewUrl = `/backend/marketing/broadcasts/${typed.id}`;
        enqueuePreview(context, 'marketing_automation:broadcast-preview-card', {
            broadcastId: typed.id,
            name: typed.name ?? typed.id,
            reviewUrl,
            estimatedAudience: 0,
            recipientCount: 0,
            diff: diffNamedFields(before ? { name: before.name, broadcastConfig: before.broadcastConfig ?? null } : null, { name: typed.name ?? before?.name, broadcastConfig: typed.broadcastConfig ?? before?.broadcastConfig ?? null }),
        });
        return { ...summary('broadcast', result?.id ?? typed.id, 'Updated the broadcast draft. It stays disabled.', ['A live broadcast cannot be changed by this tool.']), markdown: markdownFallback(typed.name ?? typed.id, reviewUrl, ['Broadcast draft updated.']) };
    },
};
const createTemplate: MarketingAiToolDefinition = {
    name: 'marketing_automation.create_email_template',
    displayName: 'Create an email template draft',
    description: 'Saves an EmailDocumentV1 as a template draft. Does not send it and does not attach it to a live campaign.',
    inputSchema: z.object({ name: z.string().min(1).max(200), document: z.unknown(), key: z.string().max(80).optional() }),
    requiredFeatures: ['marketing_automation.campaigns.manage'],
    tags: ['marketing'],
    isMutation: true,
    async handler(input, context) {
        const scope = requireToolScope(context);
        const commandBus = context.container.resolve<CommandBus>('commandBus');
        const typed = input as {
            name: string;
            document: unknown;
            key?: string;
        };
        const { result } = await commandBus.execute<Record<string, unknown>, {
            id: string;
        }>('marketing_automation.email_templates.create', { input: { ...typed, ...scope, origin: 'ai' }, ctx: buildCampaignCommandContext(context.container, scope) });
        return summary('email_template', result?.id ?? '', `Saved email template draft “${typed.name}”.`, ['The template is not used until a person places it in a campaign.']);
    },
};
const updateTemplate: MarketingAiToolDefinition = {
    name: 'marketing_automation.update_email_template',
    displayName: 'Update an email template draft',
    description: 'Updates a saved email template. Does not send email and does not publish a campaign.',
    inputSchema: z.object({ id: z.string().uuid(), name: z.string().min(1).max(200).optional(), document: z.unknown().optional() }),
    requiredFeatures: ['marketing_automation.campaigns.manage'],
    tags: ['marketing'],
    isMutation: true,
    async loadBeforeRecord(input, context): Promise<MarketingAiToolBeforeRecord | null> {
        const scope = requireToolScope(context);
        const typed = input as {
            id: string;
        };
        const em = context.container.resolve<EntityManager>('em');
        const row = await findOneWithDecryption(em, MarketingEmailTemplate, { id: typed.id, ...scope, deletedAt: null }, undefined, scope);
        if (!row)
            return null;
        return {
            recordId: row.id,
            entityType: 'marketing_automation.email_template',
            recordVersion: row.updatedAt.toISOString(),
            before: { name: row.name, document: row.document },
        };
    },
    async handler(input, context) {
        const scope = requireToolScope(context);
        const commandBus = context.container.resolve<CommandBus>('commandBus');
        const typed = input as {
            id: string;
            name?: string;
            document?: unknown;
        };
        const { result } = await commandBus.execute<Record<string, unknown>, {
            id: string;
        }>('marketing_automation.email_templates.update', { input: { ...typed, ...scope, origin: 'ai' }, ctx: buildCampaignCommandContext(context.container, scope) });
        return summary('email_template', result?.id ?? typed.id, 'Updated the email template draft.', ['No message was sent.']);
    },
};
export const marketingStudioAiTools = [
    getBrandKit,
    upsertBrandKit,
    compileDocument,
    createBroadcast,
    updateBroadcast,
    createTemplate,
    updateTemplate,
] as unknown as MarketingAiToolDefinition<never, never>[];
