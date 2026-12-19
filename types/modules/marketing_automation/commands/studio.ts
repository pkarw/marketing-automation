import type { EntityManager } from "@mikro-orm/postgresql";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { ensureOrganizationScope } from "@open-mercato/shared/lib/commands/scope";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { MarketingBrandKit, MarketingCampaign, MarketingCampaignTrigger, MarketingEmailTemplate } from "../data/entities.js";
import { campaignDefinitionSchema } from "../data/validators.js";
import { brandKitSchema, broadcastConfigSchema, emailDocumentSchema } from "../lib/email/schema.js";
import { broadcastSlug } from "../lib/email/compile-document.js";
import { enqueueSweep } from "../lib/queue.js";
import { reportError } from "@open-mercato/telemetry";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
type Scope = {
    tenantId: string;
    organizationId: string;
};
type Origin = 'ai' | 'mcp';
function requireScope(ctx: {
    auth?: {
        tenantId?: string | null;
        orgId?: string | null;
    } | null;
    systemActor?: boolean;
}, raw?: unknown): Scope {
    let tenantId = ctx.auth?.tenantId ?? null;
    let organizationId = ctx.auth?.orgId ?? null;
    if ((!tenantId || !organizationId) && ctx.systemActor === true && raw && typeof raw === 'object') {
        const carried = raw as {
            tenantId?: unknown;
            organizationId?: unknown;
        };
        if (!tenantId && typeof carried.tenantId === 'string')
            tenantId = carried.tenantId;
        if (!organizationId && typeof carried.organizationId === 'string')
            organizationId = carried.organizationId;
    }
    if (!tenantId || !organizationId) {
        throw new CrudHttpError(400, { error: 'A tenant and an organization are required' });
    }
    return { tenantId, organizationId };
}
function readOrigin(value: unknown): Origin | null {
    return value === 'ai' || value === 'mcp' ? value : null;
}
const upsertBrandKit: CommandHandler<{
    kit: unknown;
    tenantId?: string;
    organizationId?: string;
}, {
    id: string;
    updatedAt: string;
}> = {
    id: 'marketing_automation.brand_kit.upsert',
    async execute(input, ctx) {
        const scope = requireScope(ctx, input);
        ensureOrganizationScope(ctx, scope.organizationId);
        const parsed = brandKitSchema.safeParse(input.kit);
        if (!parsed.success)
            throw new CrudHttpError(400, { error: 'Invalid brand kit', code: 'marketing_automation.validation.invalidPayload' });
        const em = ctx.container.resolve<EntityManager>('em').fork();
        const existing = await findOneWithDecryption(em, MarketingBrandKit, scope, undefined, scope);
        const row = existing ?? em.create(MarketingBrandKit, { ...scope, kit: parsed.data });
        row.kit = parsed.data;
        if (!existing)
            em.persist(row);
        await em.flush();
        return { id: row.id, updatedAt: row.updatedAt.toISOString() };
    },
};
const createBroadcast: CommandHandler<Record<string, unknown>, {
    id: string;
}> = {
    id: 'marketing_automation.broadcasts.create',
    async execute(input, ctx) {
        const scope = requireScope(ctx, input);
        ensureOrganizationScope(ctx, scope.organizationId);
        const name = typeof input.name === 'string' ? input.name.trim() : '';
        if (!name)
            throw new CrudHttpError(400, { error: 'Name is required', code: 'marketing_automation.validation.invalidPayload' });
        const configParsed = broadcastConfigSchema.safeParse({
            ...(input.broadcastConfig && typeof input.broadcastConfig === 'object' ? input.broadcastConfig : {}),
            autoUtm: (input.broadcastConfig as {
                autoUtm?: unknown;
            } | undefined)?.autoUtm ?? { enabled: true, campaign: broadcastSlug(name) },
        });
        if (!configParsed.success)
            throw new CrudHttpError(400, { error: 'Invalid broadcast config', code: 'marketing_automation.validation.invalidPayload' });
        const config = configParsed.data;
        const definitionParsed = campaignDefinitionSchema.safeParse(input.definition ?? { version: 1, steps: [] });
        if (!definitionParsed.success) {
            throw new CrudHttpError(400, { error: 'Invalid definition', code: 'marketing_automation.validation.invalidPayload' });
        }
        const definition = definitionParsed.data;
        const em = ctx.container.resolve<EntityManager>('em').fork();
        const origin = readOrigin(input.origin);
        const campaign = em.create(MarketingCampaign, {
            ...scope,
            name,
            description: typeof input.description === 'string' ? input.description : null,
            isEnabled: false,
            mode: 'broadcast',
            definition: definition as unknown as Record<string, unknown>,
            broadcastConfig: config as unknown as Record<string, unknown>,
            ...(origin ? { origin } : {}),
        });
        em.persist(campaign);
        await em.flush();
        return { id: campaign.id };
    },
};
const updateBroadcast: CommandHandler<Record<string, unknown>, {
    id: string;
    updatedAt: string;
}> = {
    id: 'marketing_automation.broadcasts.update',
    async execute(input, ctx) {
        const scope = requireScope(ctx, input);
        ensureOrganizationScope(ctx, scope.organizationId);
        const id = typeof input.id === 'string' ? input.id : '';
        const em = ctx.container.resolve<EntityManager>('em').fork();
        const campaign = await findOneWithDecryption(em, MarketingCampaign, { id, ...scope, deletedAt: null, mode: 'broadcast' }, undefined, scope);
        if (!campaign)
            throw new CrudHttpError(404, { error: 'Broadcast not found' });
        if (campaign.isEnabled) {
            throw new CrudHttpError(409, { error: 'A live broadcast is not edited here', code: 'marketing_automation.validation.broadcastLive' });
        }
        if (typeof input.name === 'string' && input.name.trim())
            campaign.name = input.name.trim();
        if (input.definition) {
            const definitionParsed = campaignDefinitionSchema.safeParse(input.definition);
            if (!definitionParsed.success) {
                throw new CrudHttpError(400, { error: 'Invalid definition', code: 'marketing_automation.validation.invalidPayload' });
            }
            campaign.definition = definitionParsed.data as unknown as Record<string, unknown>;
        }
        if (input.broadcastConfig) {
            const next = broadcastConfigSchema.safeParse(input.broadcastConfig);
            if (!next.success)
                throw new CrudHttpError(400, { error: 'Invalid broadcast config', code: 'marketing_automation.validation.invalidPayload' });
            campaign.broadcastConfig = next.data as unknown as Record<string, unknown>;
        }
        const origin = readOrigin(input.origin);
        if (origin) {
            campaign.origin = origin;
            campaign.reviewedAt = null;
        }
        await em.flush();
        return { id: campaign.id, updatedAt: campaign.updatedAt.toISOString() };
    },
};
const scheduleBroadcast: CommandHandler<Record<string, unknown>, {
    id: string;
    scheduledAt: string | null;
    isEnabled: boolean;
}> = {
    id: 'marketing_automation.broadcasts.schedule',
    async execute(input, ctx) {
        const scope = requireScope(ctx, input);
        ensureOrganizationScope(ctx, scope.organizationId);
        const id = typeof input.id === 'string' ? input.id : '';
        const em = ctx.container.resolve<EntityManager>('em').fork();
        const campaign = await findOneWithDecryption(em, MarketingCampaign, { id, ...scope, deletedAt: null, mode: 'broadcast' }, undefined, scope);
        if (!campaign)
            throw new CrudHttpError(404, { error: 'Broadcast not found' });
        const currentParsed = broadcastConfigSchema.safeParse(campaign.broadcastConfig ?? {});
        if (!currentParsed.success)
            throw new CrudHttpError(400, { error: 'Invalid broadcast config', code: 'marketing_automation.validation.invalidPayload' });
        const current = currentParsed.data;
        const scheduledAt = typeof input.scheduledAt === 'string' ? input.scheduledAt : null;
        campaign.broadcastConfig = { ...current, scheduledAt } as unknown as Record<string, unknown>;
        campaign.isEnabled = true;
        await em.flush();
        const triggers = await em.count(MarketingCampaignTrigger, { campaignId: campaign.id, ...scope });
        if (triggers === 0) {
            const trigger = em.create(MarketingCampaignTrigger, {
                campaignId: campaign.id,
                ...scope,
                kind: 'schedule',
                scheduleValue: '1d',
                sweepSource: 'customers',
                sweepParams: {},
                reentryAfterDays: null,
            });
            em.persist(trigger);
            await em.flush();
        }
        if (!scheduledAt) {
            try {
                await enqueueSweep(scope);
            }
            catch (error) {
                reportError(error, {
                    module: 'marketing_automation',
                    code: 'marketing_automation.broadcast_sweep_enqueue_failed',
                    attributes: { campaignId: campaign.id },
                });
            }
        }
        return { id: campaign.id, scheduledAt, isEnabled: true };
    },
};
const duplicateBroadcast: CommandHandler<Record<string, unknown>, {
    id: string;
}> = {
    id: 'marketing_automation.broadcasts.duplicate',
    async execute(input, ctx) {
        const scope = requireScope(ctx, input);
        ensureOrganizationScope(ctx, scope.organizationId);
        const id = typeof input.id === 'string' ? input.id : '';
        const em = ctx.container.resolve<EntityManager>('em').fork();
        const source = await findOneWithDecryption(em, MarketingCampaign, { id, ...scope, deletedAt: null }, undefined, scope);
        if (!source || source.mode !== 'broadcast')
            throw new CrudHttpError(404, { error: 'Broadcast not found' });
        const configParsed = broadcastConfigSchema.safeParse(source.broadcastConfig ?? {});
        if (!configParsed.success)
            throw new CrudHttpError(400, { error: 'Invalid broadcast config', code: 'marketing_automation.validation.invalidPayload' });
        const config = configParsed.data;
        if (config.abTest) {
            config.abTest.winnerVariantId = null;
            config.abTest.evaluatedAt = null;
        }
        const copy = em.create(MarketingCampaign, {
            ...scope,
            name: typeof input.name === 'string' && input.name.trim() ? input.name.trim() : `Copy of ${source.name}`,
            description: source.description ?? null,
            isEnabled: false,
            mode: 'broadcast',
            definition: source.definition,
            broadcastConfig: config as unknown as Record<string, unknown>,
            origin: null,
            reviewedAt: null,
        });
        em.persist(copy);
        await em.flush();
        return { id: copy.id };
    },
};
const createTemplate: CommandHandler<Record<string, unknown>, {
    id: string;
}> = {
    id: 'marketing_automation.email_templates.create',
    async execute(input, ctx) {
        const scope = requireScope(ctx, input);
        ensureOrganizationScope(ctx, scope.organizationId);
        const name = typeof input.name === 'string' ? input.name.trim() : '';
        const document = emailDocumentSchema.safeParse(input.document);
        if (!name || !document.success) {
            throw new CrudHttpError(400, { error: 'Name and a valid document are required', code: 'marketing_automation.validation.invalidPayload' });
        }
        const origin = readOrigin(input.origin);
        const em = ctx.container.resolve<EntityManager>('em').fork();
        const row = em.create(MarketingEmailTemplate, {
            ...scope,
            name,
            key: typeof input.key === 'string' ? input.key : null,
            document: document.data as unknown as Record<string, unknown>,
            ...(origin ? { origin } : {}),
        });
        em.persist(row);
        await em.flush();
        return { id: row.id };
    },
};
const updateTemplate: CommandHandler<Record<string, unknown>, {
    id: string;
    updatedAt: string;
}> = {
    id: 'marketing_automation.email_templates.update',
    async execute(input, ctx) {
        const scope = requireScope(ctx, input);
        ensureOrganizationScope(ctx, scope.organizationId);
        const id = typeof input.id === 'string' ? input.id : '';
        const em = ctx.container.resolve<EntityManager>('em').fork();
        const row = await findOneWithDecryption(em, MarketingEmailTemplate, { id, ...scope, deletedAt: null }, undefined, scope);
        if (!row)
            throw new CrudHttpError(404, { error: 'Template not found' });
        if (typeof input.name === 'string' && input.name.trim())
            row.name = input.name.trim();
        if (input.document) {
            const document = emailDocumentSchema.safeParse(input.document);
            if (!document.success)
                throw new CrudHttpError(400, { error: 'Invalid document', code: 'marketing_automation.validation.invalidPayload' });
            row.document = document.data as unknown as Record<string, unknown>;
        }
        const origin = readOrigin(input.origin);
        if (origin) {
            row.origin = origin;
            row.reviewedAt = null;
        }
        else if (ctx.systemActor !== true && row.origin) {
            row.reviewedAt = new Date();
        }
        await em.flush();
        return { id: row.id, updatedAt: row.updatedAt.toISOString() };
    },
};
registerCommand(upsertBrandKit);
registerCommand(createBroadcast);
registerCommand(updateBroadcast);
registerCommand(scheduleBroadcast);
registerCommand(duplicateBroadcast);
registerCommand(createTemplate);
registerCommand(updateTemplate);
export { upsertBrandKit, createBroadcast, updateBroadcast, scheduleBroadcast, duplicateBroadcast, createTemplate, updateTemplate, };
