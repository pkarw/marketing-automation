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
import { buildMarketingLog, commandEm, deferMarketingSideEffect, readUndoPayload, requireMarketingScope, snapshotRecord, withMarketingCommandWrite, type MarketingSnapshot, type MarketingUndoPayload, } from "./shared.js";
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
    return requireMarketingScope(ctx, raw);
}
function readOrigin(value: unknown): Origin | null {
    return value === 'ai' || value === 'mcp' ? value : null;
}
type BrandKitSnapshot = MarketingSnapshot & {
    kit: Record<string, unknown>;
};
type CampaignSnapshot = MarketingSnapshot & {
    name: string;
    description: string | null;
    isEnabled: boolean;
    definition: Record<string, unknown>;
    broadcastConfig: Record<string, unknown> | null;
    origin: string | null;
    deletedAt: string | null;
};
type TemplateSnapshot = MarketingSnapshot & {
    name: string;
    key: string | null;
    document: Record<string, unknown>;
    origin: string | null;
    reviewedAt: string | null;
    deletedAt: string | null;
};
function brandKitSnapshot(row: MarketingBrandKit): BrandKitSnapshot {
    return {
        ...snapshotRecord(row as unknown as Record<string, unknown> & {
            id: string;
            tenantId: string;
            organizationId: string;
        }, ['kit', 'createdAt', 'updatedAt']),
        kit: row.kit as Record<string, unknown>,
    };
}
function campaignSnapshot(row: MarketingCampaign): CampaignSnapshot {
    return {
        ...snapshotRecord(row as unknown as Record<string, unknown> & {
            id: string;
            tenantId: string;
            organizationId: string;
        }, [
            'name', 'description', 'isEnabled', 'definition', 'broadcastConfig', 'origin', 'deletedAt', 'createdAt', 'updatedAt',
        ]),
        name: row.name,
        description: row.description ?? null,
        isEnabled: row.isEnabled,
        definition: row.definition,
        broadcastConfig: row.broadcastConfig ?? null,
        origin: row.origin ?? null,
        deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    };
}
function templateSnapshot(row: MarketingEmailTemplate): TemplateSnapshot {
    return {
        ...snapshotRecord(row as unknown as Record<string, unknown> & {
            id: string;
            tenantId: string;
            organizationId: string;
        }, [
            'name', 'key', 'document', 'origin', 'reviewedAt', 'deletedAt', 'createdAt', 'updatedAt',
        ]),
        name: row.name,
        key: row.key ?? null,
        document: row.document,
        origin: row.origin ?? null,
        reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
        deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    };
}
async function restoreCampaign(em: EntityManager, snapshot: CampaignSnapshot, scope: Scope) {
    let row = await findOneWithDecryption(em, MarketingCampaign, { id: snapshot.id, ...scope }, undefined, scope);
    if (!row) {
        row = em.create(MarketingCampaign, {
            id: snapshot.id,
            ...scope,
            name: snapshot.name,
            isEnabled: snapshot.isEnabled,
            definition: snapshot.definition,
            mode: 'broadcast',
        });
        em.persist(row);
    }
    row.name = snapshot.name;
    row.description = snapshot.description;
    row.isEnabled = snapshot.isEnabled;
    row.definition = snapshot.definition;
    row.broadcastConfig = snapshot.broadcastConfig;
    row.origin = (snapshot.origin as Origin | null) ?? null;
    row.deletedAt = snapshot.deletedAt ? new Date(snapshot.deletedAt) : null;
    await em.flush();
    return row;
}
async function restoreTemplate(em: EntityManager, snapshot: TemplateSnapshot, scope: Scope) {
    let row = await findOneWithDecryption(em, MarketingEmailTemplate, { id: snapshot.id, ...scope }, undefined, scope);
    if (!row) {
        row = em.create(MarketingEmailTemplate, {
            id: snapshot.id,
            ...scope,
            name: snapshot.name,
            document: snapshot.document,
        });
        em.persist(row);
    }
    row.name = snapshot.name;
    row.key = snapshot.key;
    row.document = snapshot.document;
    row.origin = (snapshot.origin as Origin | null) ?? null;
    row.reviewedAt = snapshot.reviewedAt ? new Date(snapshot.reviewedAt) : null;
    row.deletedAt = snapshot.deletedAt ? new Date(snapshot.deletedAt) : null;
    await em.flush();
    return row;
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
    atomicReplay: true,
    async prepare(input, ctx) {
        const scope = requireScope(ctx, input);
        const existing = await findOneWithDecryption(commandEm(ctx), MarketingBrandKit, scope, undefined, scope);
        return { before: existing ? brandKitSnapshot(existing) : undefined };
    },
    async execute(input, ctx) {
        const scope = requireScope(ctx, input);
        ensureOrganizationScope(ctx, scope.organizationId);
        const parsed = brandKitSchema.safeParse(input.kit);
        if (!parsed.success)
            throw new CrudHttpError(400, { error: 'Invalid brand kit', code: 'marketing_automation.validation.invalidPayload' });
        return withMarketingCommandWrite(ctx, async (em) => {
            const existing = await findOneWithDecryption(em, MarketingBrandKit, scope, undefined, scope);
            const row = existing ?? em.create(MarketingBrandKit, { ...scope, kit: parsed.data });
            row.kit = parsed.data;
            if (!existing)
                em.persist(row);
            await em.flush();
            return { id: row.id, updatedAt: row.updatedAt.toISOString() };
        });
    },
    async captureAfter(input, result, ctx) {
        const scope = requireScope(ctx, input);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingBrandKit, { id: result.id, ...scope }, undefined, scope);
        return row ? brandKitSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as BrandKitSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.brand_kit.upsert',
            actionFallback: 'Update brand kit',
            resourceKind: 'marketing_automation.brand_kit',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const payload = readUndoPayload<MarketingUndoPayload<BrandKitSnapshot>>(logEntry);
        await withMarketingCommandWrite(ctx, async (em) => {
            if (!payload?.before) {
                const after = payload?.after;
                if (!after)
                    return;
                const row = await findOneWithDecryption(em, MarketingBrandKit, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
                if (row) {
                    em.remove(row);
                    await em.flush();
                }
                return;
            }
            const before = payload.before;
            const row = await findOneWithDecryption(em, MarketingBrandKit, { id: before.id, tenantId: before.tenantId, organizationId: before.organizationId }, undefined, { tenantId: before.tenantId, organizationId: before.organizationId });
            if (!row)
                return;
            row.kit = before.kit;
            await em.flush();
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<BrandKitSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo brand kit upsert without a snapshot' });
        return upsertBrandKit.execute({ kit: after.kit, tenantId: after.tenantId, organizationId: after.organizationId }, ctx);
    },
};
const createBroadcast: CommandHandler<Record<string, unknown>, {
    id: string;
}> = {
    id: 'marketing_automation.broadcasts.create',
    atomicReplay: true,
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
        return withMarketingCommandWrite(ctx, async (em) => {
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
        });
    },
    async captureAfter(input, result, ctx) {
        const scope = requireScope(ctx, input);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingCampaign, { id: result.id, ...scope }, undefined, scope);
        return row ? campaignSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as CampaignSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.broadcasts.create',
            actionFallback: 'Create broadcast',
            resourceKind: 'marketing_automation.broadcast',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotAfter: after,
            undo: { after },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<CampaignSnapshot>>(logEntry)?.after;
        if (!after)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingCampaign, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row)
                return;
            row.deletedAt = new Date();
            row.isEnabled = false;
            await em.flush();
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<CampaignSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo broadcast create without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreCampaign(em, { ...after, deletedAt: null }, { tenantId: after.tenantId, organizationId: after.organizationId });
        });
        return { id: after.id };
    },
};
const updateBroadcast: CommandHandler<Record<string, unknown>, {
    id: string;
    updatedAt: string;
}> = {
    id: 'marketing_automation.broadcasts.update',
    atomicReplay: true,
    async prepare(input, ctx) {
        const scope = requireScope(ctx, input);
        const id = typeof input.id === 'string' ? input.id : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingCampaign, { id, ...scope, deletedAt: null, mode: 'broadcast' }, undefined, scope);
        return { before: row ? campaignSnapshot(row) : undefined };
    },
    async execute(input, ctx) {
        const scope = requireScope(ctx, input);
        ensureOrganizationScope(ctx, scope.organizationId);
        const id = typeof input.id === 'string' ? input.id : '';
        return withMarketingCommandWrite(ctx, async (em) => {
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
        });
    },
    async captureAfter(input, result, ctx) {
        const scope = requireScope(ctx, input);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingCampaign, { id: result.id, ...scope }, undefined, scope);
        return row ? campaignSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as CampaignSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.broadcasts.update',
            actionFallback: 'Update broadcast',
            resourceKind: 'marketing_automation.broadcast',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<CampaignSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreCampaign(em, before, { tenantId: before.tenantId, organizationId: before.organizationId });
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<CampaignSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo broadcast update without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreCampaign(em, after, { tenantId: after.tenantId, organizationId: after.organizationId });
        });
        return { id: after.id, updatedAt: typeof after.updatedAt === 'string' ? after.updatedAt : new Date().toISOString() };
    },
};
const scheduleBroadcast: CommandHandler<Record<string, unknown>, {
    id: string;
    scheduledAt: string | null;
    isEnabled: boolean;
}> = {
    id: 'marketing_automation.broadcasts.schedule',
    atomicReplay: true,
    async prepare(input, ctx) {
        const scope = requireScope(ctx, input);
        const id = typeof input.id === 'string' ? input.id : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingCampaign, { id, ...scope, deletedAt: null, mode: 'broadcast' }, undefined, scope);
        return { before: row ? campaignSnapshot(row) : undefined };
    },
    async execute(input, ctx) {
        const scope = requireScope(ctx, input);
        ensureOrganizationScope(ctx, scope.organizationId);
        const id = typeof input.id === 'string' ? input.id : '';
        return withMarketingCommandWrite(ctx, async (em) => {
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
                await deferMarketingSideEffect(em, async () => {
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
                });
            }
            return { id: campaign.id, scheduledAt, isEnabled: true };
        });
    },
    async captureAfter(input, result, ctx) {
        const scope = requireScope(ctx, input);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingCampaign, { id: result.id, ...scope }, undefined, scope);
        return row ? campaignSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as CampaignSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.broadcasts.schedule',
            actionFallback: 'Schedule broadcast',
            resourceKind: 'marketing_automation.broadcast',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<CampaignSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreCampaign(em, before, { tenantId: before.tenantId, organizationId: before.organizationId });
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<CampaignSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo broadcast schedule without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreCampaign(em, after, { tenantId: after.tenantId, organizationId: after.organizationId });
        });
        return { id: after.id, scheduledAt: null, isEnabled: after.isEnabled };
    },
};
const duplicateBroadcast: CommandHandler<Record<string, unknown>, {
    id: string;
}> = {
    id: 'marketing_automation.broadcasts.duplicate',
    atomicReplay: true,
    async execute(input, ctx) {
        const scope = requireScope(ctx, input);
        ensureOrganizationScope(ctx, scope.organizationId);
        const id = typeof input.id === 'string' ? input.id : '';
        return withMarketingCommandWrite(ctx, async (em) => {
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
        });
    },
    async captureAfter(input, result, ctx) {
        const scope = requireScope(ctx, input);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingCampaign, { id: result.id, ...scope }, undefined, scope);
        return row ? campaignSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as CampaignSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.broadcasts.duplicate',
            actionFallback: 'Duplicate broadcast',
            resourceKind: 'marketing_automation.broadcast',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotAfter: after,
            undo: { after },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<CampaignSnapshot>>(logEntry)?.after;
        if (!after)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingCampaign, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row)
                return;
            row.deletedAt = new Date();
            await em.flush();
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<CampaignSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo broadcast duplicate without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreCampaign(em, { ...after, deletedAt: null }, { tenantId: after.tenantId, organizationId: after.organizationId });
        });
        return { id: after.id };
    },
};
const createTemplate: CommandHandler<Record<string, unknown>, {
    id: string;
}> = {
    id: 'marketing_automation.email_templates.create',
    atomicReplay: true,
    async execute(input, ctx) {
        const scope = requireScope(ctx, input);
        ensureOrganizationScope(ctx, scope.organizationId);
        const name = typeof input.name === 'string' ? input.name.trim() : '';
        const document = emailDocumentSchema.safeParse(input.document);
        if (!name || !document.success) {
            throw new CrudHttpError(400, { error: 'Name and a valid document are required', code: 'marketing_automation.validation.invalidPayload' });
        }
        return withMarketingCommandWrite(ctx, async (em) => {
            const origin = readOrigin(input.origin);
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
        });
    },
    async captureAfter(input, result, ctx) {
        const scope = requireScope(ctx, input);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingEmailTemplate, { id: result.id, ...scope }, undefined, scope);
        return row ? templateSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as TemplateSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.email_templates.create',
            actionFallback: 'Create email template',
            resourceKind: 'marketing_automation.email_template',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotAfter: after,
            undo: { after },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<TemplateSnapshot>>(logEntry)?.after;
        if (!after)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingEmailTemplate, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row)
                return;
            row.deletedAt = new Date();
            await em.flush();
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<TemplateSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo template create without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreTemplate(em, { ...after, deletedAt: null }, { tenantId: after.tenantId, organizationId: after.organizationId });
        });
        return { id: after.id };
    },
};
const updateTemplate: CommandHandler<Record<string, unknown>, {
    id: string;
    updatedAt: string;
}> = {
    id: 'marketing_automation.email_templates.update',
    atomicReplay: true,
    async prepare(input, ctx) {
        const scope = requireScope(ctx, input);
        const id = typeof input.id === 'string' ? input.id : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingEmailTemplate, { id, ...scope, deletedAt: null }, undefined, scope);
        return { before: row ? templateSnapshot(row) : undefined };
    },
    async execute(input, ctx) {
        const scope = requireScope(ctx, input);
        ensureOrganizationScope(ctx, scope.organizationId);
        const id = typeof input.id === 'string' ? input.id : '';
        return withMarketingCommandWrite(ctx, async (em) => {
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
            const { recordTemplateRevision } = await import("../lib/template-revisions.js");
            await recordTemplateRevision(em, scope, {
                templateId: row.id,
                templateKind: 'email',
                snapshot: { name: row.name, document: row.document },
                changeSummary: 'saved',
                actorId: typeof ctx.auth?.sub === 'string' ? ctx.auth.sub : null,
            });
            return { id: row.id, updatedAt: row.updatedAt.toISOString() };
        });
    },
    async captureAfter(input, result, ctx) {
        const scope = requireScope(ctx, input);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingEmailTemplate, { id: result.id, ...scope }, undefined, scope);
        return row ? templateSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as TemplateSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.email_templates.update',
            actionFallback: 'Update email template',
            resourceKind: 'marketing_automation.email_template',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<TemplateSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreTemplate(em, before, { tenantId: before.tenantId, organizationId: before.organizationId });
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<TemplateSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo template update without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreTemplate(em, after, { tenantId: after.tenantId, organizationId: after.organizationId });
        });
        return { id: after.id, updatedAt: typeof after.updatedAt === 'string' ? after.updatedAt : new Date().toISOString() };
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
