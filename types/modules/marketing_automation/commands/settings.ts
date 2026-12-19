import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingFatiguePolicy } from "../data/entities.js";
import { validateChannelCaps } from "../lib/engine/fatigue.js";
import { normalizeTierThresholds } from "../lib/engine/tiers.js";
import { TIER_CONFIG_NAME } from "../lib/tiers.js";
import { PRODUCT_URL_TEMPLATE_CONFIG } from "../lib/recommendations.js";
import { BRAND_VOICE_CONFIG } from "../lib/ai-copy.js";
import { REFERRAL_URL_TEMPLATE_CONFIG } from "../lib/referrals.js";
import { LEAD_ROUTING_CONFIG } from "../lib/lead-routing.js";
import { AUTO_APPLY_CONFIG_NAME, AUTO_APPLY_MARGIN_CONFIG_NAME } from "../lib/auto-winner.js";
import { VALUE_HORIZON_CONFIG_NAME } from "../lib/value-horizon.js";
import { WINNER_METRIC_CONFIG_NAME } from "../lib/winner-metric.js";
import { PAUSE_ON_OPEN_DEAL_CONFIG } from "../lib/deal-guard-policy.js";
import { ATTRIBUTION_CONFIG_KEY, SALES_REPLY_PAUSE_CONFIG_KEY, readAttributionConfig, readSalesReplyPauseConfig, } from "../lib/attribution-config.js";
import { CONSENT_POLICY_LEGACY_CONFIG, CONSENT_POLICY_VERSION, CONSENT_POLICY_VERSION_CONFIG, UNRECORDED_CONSENT_CONFIG, } from "../lib/consent-policy.js";
import { buildMarketingLog, commandEm, readUndoPayload, requireMarketingScope, withMarketingCommandWrite, } from "./shared.js";
const MODULE_ID = 'marketing_automation';
type ConfigScope = {
    tenantId?: string | null;
    organizationId?: string | null;
};
type ModuleConfigLike = {
    getValue<T = unknown>(moduleId: string, name: string, options?: {
        defaultValue?: T | null;
        scope?: ConfigScope;
    }): Promise<T | null>;
    setValue(moduleId: string, name: string, value: unknown, scope?: ConfigScope): Promise<unknown>;
};
const SETTINGS_KEYS = [
    PRODUCT_URL_TEMPLATE_CONFIG,
    BRAND_VOICE_CONFIG,
    REFERRAL_URL_TEMPLATE_CONFIG,
    LEAD_ROUTING_CONFIG,
    TIER_CONFIG_NAME,
    AUTO_APPLY_CONFIG_NAME,
    AUTO_APPLY_MARGIN_CONFIG_NAME,
    WINNER_METRIC_CONFIG_NAME,
    VALUE_HORIZON_CONFIG_NAME,
    PAUSE_ON_OPEN_DEAL_CONFIG,
    ATTRIBUTION_CONFIG_KEY,
    SALES_REPLY_PAUSE_CONFIG_KEY,
    'serviceGuardConfig',
    'enterpriseReview',
    'requireDifferentReviewer',
    'approvalsWorkflowBridge',
    UNRECORDED_CONSENT_CONFIG,
    CONSENT_POLICY_VERSION_CONFIG,
    CONSENT_POLICY_LEGACY_CONFIG,
] as const;
async function snapshotSettings(service: ModuleConfigLike, scope: ConfigScope): Promise<Record<string, unknown>> {
    const entries = await Promise.all(SETTINGS_KEYS.map(async (key) => [key, await service.getValue(MODULE_ID, key, { scope })] as const));
    return Object.fromEntries(entries);
}
async function restoreSettings(service: ModuleConfigLike, scope: ConfigScope, snapshot: Record<string, unknown>) {
    for (const key of SETTINGS_KEYS) {
        if (key in snapshot)
            await service.setValue(MODULE_ID, key, snapshot[key], scope);
    }
}
function isHttpUrlTemplate(value: string): boolean {
    if (value === '')
        return true;
    const filled = value.replace(/\{[a-z]+\}/gi, 'x');
    if (filled.startsWith('/'))
        return true;
    try {
        const url = new URL(filled);
        return url.protocol === 'http:' || url.protocol === 'https:';
    }
    catch {
        return false;
    }
}
export const settingsBodySchema = z.object({
    productUrlTemplate: z.string().trim().max(500)
        .refine((value) => value === '' || value.includes('{sku}'), { message: 'must contain {sku}' })
        .refine(isHttpUrlTemplate, { message: 'must be an http or https URL' })
        .optional(),
    brandVoice: z.string().trim().max(1000).optional(),
    referralUrlTemplate: z.string().trim().max(500)
        .refine((value) => value === '' || value.includes('{code}'), { message: 'must contain {code}' })
        .refine(isHttpUrlTemplate, { message: 'must be an http or https URL' })
        .optional(),
    leadRoutingUserIds: z.array(z.string().uuid()).max(100).optional(),
    loyaltyTiers: z.array(z.object({
        key: z.string().trim().min(1).max(50),
        minPoints: z.coerce.number().int().min(0),
    })).max(10).optional(),
    autoApplySplitWinner: z.boolean().optional(),
    autoApplySplitWinnerMargin: z.coerce.number().min(0.05).max(5).optional(),
    splitWinnerMetric: z.enum(['clicks', 'revenue']).optional(),
    valueHorizonYears: z.coerce.number().min(0.5).max(5).optional(),
    unrecordedConsentAllowsSending: z.boolean().optional(),
    pauseOnOpenDeal: z.boolean().optional(),
    attributionConfig: z.object({
        model: z.enum(['first_touch', 'last_touch', 'linear']).optional(),
        emailClickDays: z.coerce.number().int().min(1).max(90).optional(),
        emailOpenEnabled: z.boolean().optional(),
        emailOpenDays: z.coerce.number().int().min(1).max(14).optional(),
        smsClickHours: z.coerce.number().int().min(1).max(168).optional(),
        dealDays: z.coerce.number().int().min(7).max(180).optional(),
        formDays: z.coerce.number().int().min(1).max(180).optional(),
        revenueMode: z.enum(['net_paid', 'gross_placed']).optional(),
    }).optional(),
    enterpriseReview: z.boolean().optional(),
    requireDifferentReviewer: z.boolean().optional(),
    approvalsWorkflowBridge: z.boolean().optional(),
    serviceGuardConfig: z.object({
        enabled: z.boolean().optional(),
        onOpenReturn: z.boolean().optional(),
        onOpenWarranty: z.boolean().optional(),
        behavior: z.enum(['hold', 'skip', 'exit']).optional(),
        holdDays: z.coerce.number().int().min(1).max(90).optional(),
    }).optional(),
    salesReplyAutoPauseConfig: z.object({
        enabled: z.boolean().optional(),
        scope: z.enum(['person', 'company']).optional(),
        reaction: z.enum(['pause', 'exit']).optional(),
        pauseDays: z.coerce.number().int().min(1).max(180).optional(),
    }).optional(),
});
const updateSettings: CommandHandler<Record<string, unknown>, {
    ok: true;
}> = {
    id: 'marketing_automation.settings.update',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const service = ctx.container.resolve<ModuleConfigLike>('moduleConfigService');
        return { before: await snapshotSettings(service, scope) };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = settingsBodySchema.safeParse(raw);
        if (!parsed.success) {
            const issue = parsed.error.issues[0];
            throw new CrudHttpError(400, {
                error: issue ? `${issue.path.join('.') || 'payload'}: ${issue.message}` : 'Invalid payload',
                code: 'marketing_automation.validation.invalidPayload',
            });
        }
        let service: ModuleConfigLike;
        try {
            service = ctx.container.resolve<ModuleConfigLike>('moduleConfigService');
        }
        catch {
            throw new CrudHttpError(503, { error: 'Configuration service unavailable', code: 'marketing_automation.errors.configUnavailable' });
        }
        if (parsed.data.productUrlTemplate !== undefined)
            await service.setValue(MODULE_ID, PRODUCT_URL_TEMPLATE_CONFIG, parsed.data.productUrlTemplate, scope);
        if (parsed.data.brandVoice !== undefined)
            await service.setValue(MODULE_ID, BRAND_VOICE_CONFIG, parsed.data.brandVoice, scope);
        if (parsed.data.referralUrlTemplate !== undefined)
            await service.setValue(MODULE_ID, REFERRAL_URL_TEMPLATE_CONFIG, parsed.data.referralUrlTemplate, scope);
        if (parsed.data.leadRoutingUserIds !== undefined)
            await service.setValue(MODULE_ID, LEAD_ROUTING_CONFIG, [...new Set(parsed.data.leadRoutingUserIds)], scope);
        if (parsed.data.autoApplySplitWinner !== undefined)
            await service.setValue(MODULE_ID, AUTO_APPLY_CONFIG_NAME, parsed.data.autoApplySplitWinner, scope);
        if (parsed.data.autoApplySplitWinnerMargin !== undefined)
            await service.setValue(MODULE_ID, AUTO_APPLY_MARGIN_CONFIG_NAME, parsed.data.autoApplySplitWinnerMargin, scope);
        if (parsed.data.splitWinnerMetric !== undefined)
            await service.setValue(MODULE_ID, WINNER_METRIC_CONFIG_NAME, parsed.data.splitWinnerMetric, scope);
        if (parsed.data.valueHorizonYears !== undefined)
            await service.setValue(MODULE_ID, VALUE_HORIZON_CONFIG_NAME, parsed.data.valueHorizonYears, scope);
        if (parsed.data.pauseOnOpenDeal !== undefined)
            await service.setValue(MODULE_ID, PAUSE_ON_OPEN_DEAL_CONFIG, parsed.data.pauseOnOpenDeal, scope);
        if (parsed.data.attributionConfig !== undefined)
            await service.setValue(MODULE_ID, ATTRIBUTION_CONFIG_KEY, readAttributionConfig(parsed.data.attributionConfig), scope);
        if (parsed.data.salesReplyAutoPauseConfig !== undefined)
            await service.setValue(MODULE_ID, SALES_REPLY_PAUSE_CONFIG_KEY, readSalesReplyPauseConfig(parsed.data.salesReplyAutoPauseConfig), scope);
        if (parsed.data.serviceGuardConfig !== undefined)
            await service.setValue(MODULE_ID, 'serviceGuardConfig', parsed.data.serviceGuardConfig, scope);
        if (parsed.data.enterpriseReview !== undefined)
            await service.setValue(MODULE_ID, 'enterpriseReview', parsed.data.enterpriseReview, scope);
        if (parsed.data.requireDifferentReviewer !== undefined)
            await service.setValue(MODULE_ID, 'requireDifferentReviewer', parsed.data.requireDifferentReviewer, scope);
        if (parsed.data.approvalsWorkflowBridge !== undefined)
            await service.setValue(MODULE_ID, 'approvalsWorkflowBridge', parsed.data.approvalsWorkflowBridge, scope);
        if (parsed.data.unrecordedConsentAllowsSending !== undefined) {
            await service.setValue(MODULE_ID, UNRECORDED_CONSENT_CONFIG, parsed.data.unrecordedConsentAllowsSending, scope);
            await service.setValue(MODULE_ID, CONSENT_POLICY_VERSION_CONFIG, CONSENT_POLICY_VERSION, scope);
            await service.setValue(MODULE_ID, CONSENT_POLICY_LEGACY_CONFIG, false, scope);
        }
        if (parsed.data.loyaltyTiers !== undefined)
            await service.setValue(MODULE_ID, TIER_CONFIG_NAME, normalizeTierThresholds(parsed.data.loyaltyTiers), scope);
        return { ok: true as const };
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const service = ctx.container.resolve<ModuleConfigLike>('moduleConfigService');
        return snapshotSettings(service, scope);
    },
    async buildLog({ snapshots, ctx }) {
        const scope = requireMarketingScope(ctx, {});
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.settings.update',
            actionFallback: 'Update marketing settings',
            resourceKind: 'marketing_automation.settings',
            resourceId: `${scope.tenantId}:${scope.organizationId}`,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<{
            before?: Record<string, unknown>;
        }>(logEntry)?.before;
        if (!before)
            return;
        const scope = requireMarketingScope(ctx, logEntry);
        const service = ctx.container.resolve<ModuleConfigLike>('moduleConfigService');
        await restoreSettings(service, scope, before);
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<{
            after?: Record<string, unknown>;
        }>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo settings update without a snapshot' });
        const scope = requireMarketingScope(ctx, logEntry);
        const service = ctx.container.resolve<ModuleConfigLike>('moduleConfigService');
        await restoreSettings(service, scope, after);
        return { ok: true as const };
    },
};
const fatiguePatchSchema = z.object({
    enabled: z.boolean().optional(),
    scope: z.enum(['tenant', 'sales_channel']).optional(),
    max24h: z.number().int().min(0).max(50).optional(),
    max7d: z.number().int().min(0).max(100).optional(),
    max30d: z.number().int().min(0).max(300).nullable().optional(),
    channelCaps: z.record(z.string(), z.number().int().min(0)).optional(),
    allowHighPriorityOverflow: z.boolean().optional(),
    onLimit: z.enum(['defer_until_slot', 'skip']).optional(),
    maxDeferHours: z.number().int().min(1).max(168).optional(),
    respectQuietHours: z.boolean().optional(),
    salesChannelId: z.string().uuid().nullable().optional(),
});
function fatigueSnapshot(row: MarketingFatiguePolicy) {
    return {
        id: row.id,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
        salesChannelId: row.salesChannelId ?? null,
        enabled: row.enabled,
        scope: row.scope,
        max24h: row.max24h,
        max7d: row.max7d,
        max30d: row.max30d ?? null,
        channelCaps: row.channelCaps ?? {},
        allowHighPriorityOverflow: row.allowHighPriorityOverflow,
        onLimit: row.onLimit,
        maxDeferHours: row.maxDeferHours,
        respectQuietHours: row.respectQuietHours,
    };
}
async function restoreFatigue(em: EntityManager, snapshot: ReturnType<typeof fatigueSnapshot>) {
    const scope = { tenantId: snapshot.tenantId, organizationId: snapshot.organizationId };
    let row = await findOneWithDecryption(em, MarketingFatiguePolicy, { id: snapshot.id, ...scope }, undefined, scope);
    if (!row) {
        row = em.create(MarketingFatiguePolicy, { id: snapshot.id, ...scope, salesChannelId: snapshot.salesChannelId });
        em.persist(row);
    }
    Object.assign(row, snapshot);
    await em.flush();
    return row;
}
const upsertFatigue: CommandHandler<Record<string, unknown>, {
    id: string;
    enabled: boolean;
}> = {
    id: 'marketing_automation.fatigue_policy.upsert',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = fatiguePatchSchema.safeParse(raw);
        const salesChannelId = parsed.success && parsed.data.scope === 'sales_channel' ? parsed.data.salesChannelId ?? null : null;
        const row = await findOneWithDecryption(commandEm(ctx), MarketingFatiguePolicy, { ...scope, salesChannelId }, undefined, scope);
        return { before: row ? fatigueSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = fatiguePatchSchema.safeParse(raw);
        if (!parsed.success)
            throw new CrudHttpError(400, { error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' });
        return withMarketingCommandWrite(ctx, async (em) => {
            const salesChannelId = parsed.data.scope === 'sales_channel' ? parsed.data.salesChannelId ?? null : null;
            let row = await findOneWithDecryption(em, MarketingFatiguePolicy, { ...scope, salesChannelId }, undefined, scope);
            if (!row) {
                row = em.create(MarketingFatiguePolicy, { ...scope, salesChannelId });
                em.persist(row);
            }
            Object.assign(row, parsed.data);
            const invalid = validateChannelCaps({ max7d: row.max7d, channelCaps: row.channelCaps ?? {} });
            if (invalid)
                throw new CrudHttpError(400, { error: 'Channel cap exceeds shared budget', code: 'marketing_automation.fatigue.channelCap', channel: invalid });
            await em.flush();
            return { id: row.id, enabled: row.enabled };
        });
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingFatiguePolicy, { id: result.id, ...scope }, undefined, scope);
        return row ? fatigueSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as ReturnType<typeof fatigueSnapshot> | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.fatigue_policy.upsert',
            actionFallback: 'Update fatigue policy',
            resourceKind: 'marketing_automation.fatigue_policy',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const payload = readUndoPayload<{
            before?: ReturnType<typeof fatigueSnapshot> | null;
            after?: ReturnType<typeof fatigueSnapshot>;
        }>(logEntry);
        await withMarketingCommandWrite(ctx, async (em) => {
            if (payload?.before) {
                await restoreFatigue(em, payload.before);
                return;
            }
            const after = payload?.after;
            if (!after)
                return;
            const row = await findOneWithDecryption(em, MarketingFatiguePolicy, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (row) {
                em.remove(row);
                await em.flush();
            }
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<{
            after?: ReturnType<typeof fatigueSnapshot>;
        }>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo fatigue policy without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => { await restoreFatigue(em, after); });
        return { id: after.id, enabled: after.enabled };
    },
};
registerCommand(updateSettings);
registerCommand(upsertFatigue);
