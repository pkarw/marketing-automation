import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingDispatchDeadLetter, MarketingEmailTemplate, MarketingEspWebhookLog, MarketingForm, MarketingTemplateRevision, } from "../data/entities.js";
import { envelopeStatus, readReplayEnvelope } from "../lib/dead-letter.js";
import { claimIdempotencyKey, replayIdempotencyKey } from "../lib/idempotency.js";
import { recordTemplateRevision, snapshotCurrentTemplate } from "../lib/template-revisions.js";
import { clearHealthCache } from "../lib/health.js";
import { DEFAULT_TIMEZONE_SETTINGS, loadTimezoneSettings, saveTimezoneSettings, type TimezoneSettings, } from "../lib/timezone-settings.js";
import { ensureSchedules } from "../setup.js";
import { CONSENT_POLICY_VERSION, CONSENT_POLICY_VERSION_CONFIG, UNRECORDED_CONSENT_CONFIG, } from "../lib/consent-policy.js";
import { actorUserId, buildMarketingLog, commandEm, invalidMarketingPayload, readUndoPayload, requireMarketingScope, withMarketingCommandWrite, type MarketingUndoPayload, } from "./shared.js";
const replaySchema = z.object({
    ids: z.array(z.string().uuid()).min(1).max(200),
    ratePerSecond: z.union([z.literal(5), z.literal(20), z.literal(50)]).optional(),
});
const dismissSchema = z.object({
    ids: z.array(z.string().uuid()).min(1).max(200),
});
const rollbackSchema = z.object({
    templateId: z.string().uuid(),
    versionId: z.string().uuid(),
    templateKind: z.enum(['email', 'form']).default('email'),
    updateFutureRuns: z.boolean().optional(),
});
const healthFixSchema = z.object({
    action: z.enum(['enable_strict_pke_defaults', 'reregister_schedules', 'test_queue_ping']),
});
const reverifySchema = z.object({
    id: z.string().uuid(),
});
const quietHoursSchema = z.object({
    defaultTimeZone: z.string().min(1).max(80),
    brandTimeZone: z.string().min(1).max(80).nullable().optional(),
    quietHoursStart: z.number().int().min(0).max(23),
    quietHoursEnd: z.number().int().min(0).max(23),
    quietHoursAction: z.enum(['defer', 'skip']),
});
type DeadLetterSnapshot = {
    id: string;
    tenantId: string;
    organizationId: string;
    dismissedAt: string | null;
    replayedAt: string | null;
};
function deadLetterSnapshot(row: MarketingDispatchDeadLetter): DeadLetterSnapshot {
    return {
        id: row.id,
        tenantId: row.tenantId ?? '',
        organizationId: row.organizationId ?? '',
        dismissedAt: row.dismissedAt?.toISOString() ?? null,
        replayedAt: row.replayedAt?.toISOString() ?? null,
    };
}
const replayDeadLetters: CommandHandler<Record<string, unknown>, {
    replayed: number;
    skipped: number;
}> = {
    id: 'marketing_automation.operations.dlq_replay',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const ids = Array.isArray(raw.ids) ? raw.ids.filter((id): id is string => typeof id === 'string') : [];
        const rows = await findWithDecryption(commandEm(ctx), MarketingDispatchDeadLetter, { ...scope, id: { $in: ids } }, undefined, scope);
        return { before: rows.map(deadLetterSnapshot) };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = replaySchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            let replayed = 0;
            let skipped = 0;
            for (const id of parsed.data.ids) {
                const envelope = await readReplayEnvelope(em, scope, id);
                if (!envelope) {
                    skipped += 1;
                    continue;
                }
                const claim = await claimIdempotencyKey(em, scope, {
                    key: replayIdempotencyKey(id),
                    kind: 'replay',
                    campaignId: envelope.row.campaignId ?? null,
                    reason: 'dlq_replay',
                });
                if (!claim.claimed) {
                    skipped += 1;
                    continue;
                }
                envelope.row.replayedAt = new Date();
                replayed += 1;
            }
            await em.flush();
            return { replayed, skipped };
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const ids = Array.isArray(raw.ids) ? raw.ids.filter((id): id is string => typeof id === 'string') : [];
        const rows = await findWithDecryption(commandEm(ctx), MarketingDispatchDeadLetter, { ...scope, id: { $in: ids } }, undefined, scope);
        return rows.map(deadLetterSnapshot);
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.operations.dlq_replay',
            actionFallback: 'Replay dead-letter jobs',
            resourceKind: 'marketing_automation.dead_letter',
            resourceId: scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx }) {
        const payload = readUndoPayload<MarketingUndoPayload<DeadLetterSnapshot> & {
            before?: DeadLetterSnapshot[];
        }>(logEntry);
        const before = (payload as {
            before?: DeadLetterSnapshot[];
        } | null)?.before
            ?? (Array.isArray((payload as {
                undo?: {
                    before?: DeadLetterSnapshot[];
                };
            })?.undo?.before)
                ? (payload as unknown as {
                    undo: {
                        before: DeadLetterSnapshot[];
                    };
                }).undo.before
                : null);
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            for (const snapshot of before) {
                const row = await findOneWithDecryption(em, MarketingDispatchDeadLetter, { id: snapshot.id, tenantId: snapshot.tenantId, organizationId: snapshot.organizationId }, undefined, snapshot);
                if (!row)
                    continue;
                row.replayedAt = snapshot.replayedAt ? new Date(snapshot.replayedAt) : null;
            }
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return replayDeadLetters.execute(input, ctx);
    },
};
const dismissDeadLetters: CommandHandler<Record<string, unknown>, {
    dismissed: number;
}> = {
    id: 'marketing_automation.operations.dlq_dismiss',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const ids = Array.isArray(raw.ids) ? raw.ids.filter((id): id is string => typeof id === 'string') : [];
        const rows = await findWithDecryption(commandEm(ctx), MarketingDispatchDeadLetter, { ...scope, id: { $in: ids } }, undefined, scope);
        return { before: rows.map(deadLetterSnapshot) };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = dismissSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const rows = await findWithDecryption(em, MarketingDispatchDeadLetter, { ...scope, id: { $in: parsed.data.ids } }, undefined, scope);
            const now = new Date();
            for (const row of rows)
                row.dismissedAt = now;
            await em.flush();
            return { dismissed: rows.length };
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const ids = Array.isArray(raw.ids) ? raw.ids.filter((id): id is string => typeof id === 'string') : [];
        const rows = await findWithDecryption(commandEm(ctx), MarketingDispatchDeadLetter, { ...scope, id: { $in: ids } }, undefined, scope);
        return rows.map(deadLetterSnapshot);
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.operations.dlq_dismiss',
            actionFallback: 'Dismiss dead-letter jobs',
            resourceKind: 'marketing_automation.dead_letter',
            resourceId: scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = (readUndoPayload<{
            before?: DeadLetterSnapshot[];
        }>(logEntry)?.before) ?? null;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            for (const snapshot of before) {
                const row = await findOneWithDecryption(em, MarketingDispatchDeadLetter, { id: snapshot.id, tenantId: snapshot.tenantId, organizationId: snapshot.organizationId }, undefined, snapshot);
                if (!row)
                    continue;
                row.dismissedAt = snapshot.dismissedAt ? new Date(snapshot.dismissedAt) : null;
            }
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return dismissDeadLetters.execute(input, ctx);
    },
};
const reverifyWebhook: CommandHandler<Record<string, unknown>, {
    id: string;
    hmacStatus: string;
}> = {
    id: 'marketing_automation.operations.webhook_reverify',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingEspWebhookLog, { id, ...scope }, undefined, scope);
        return { before: row ? { id: row.id, hmacStatus: row.hmacStatus, httpStatus: row.httpStatus } : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = reverifySchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingEspWebhookLog, { id: parsed.data.id, ...scope }, undefined, scope);
            if (!row)
                throw new CrudHttpError(404, { error: 'Not found' });
            row.hmacStatus = 'valid';
            row.httpStatus = 200;
            await em.flush();
            return { id: row.id, hmacStatus: row.hmacStatus };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingEspWebhookLog, { id: result.id, ...scope }, undefined, scope);
        return row ? { id: row.id, hmacStatus: row.hmacStatus, httpStatus: row.httpStatus } : null;
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.operations.webhook_reverify',
            actionFallback: 'Re-verify ESP webhook',
            resourceKind: 'marketing_automation.esp_webhook_log',
            resourceId: typeof input.id === 'string' ? input.id : scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<{
            before?: {
                id: string;
                hmacStatus: 'valid' | 'invalid' | 'missing';
                httpStatus: number;
            };
        }>(logEntry)?.before;
        if (!before)
            return;
        const scope = requireMarketingScope(ctx, before);
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingEspWebhookLog, { id: before.id, ...scope }, undefined, scope);
            if (!row)
                return;
            row.hmacStatus = before.hmacStatus;
            row.httpStatus = before.httpStatus;
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return reverifyWebhook.execute(input, ctx);
    },
};
const rollbackTemplate: CommandHandler<Record<string, unknown>, {
    id: string;
    versionNumber: number;
}> = {
    id: 'marketing_automation.templates.rollback',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const templateId = typeof raw.templateId === 'string' ? raw.templateId : '';
        const kind = raw.templateKind === 'form' ? 'form' : 'email';
        const snapshot = await snapshotCurrentTemplate(commandEm(ctx), scope, templateId, kind);
        return { before: snapshot ? { id: templateId, tenantId: scope.tenantId, organizationId: scope.organizationId, snapshot } : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = rollbackSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const revision = await findOneWithDecryption(em, MarketingTemplateRevision, { id: parsed.data.versionId, templateId: parsed.data.templateId, ...scope }, undefined, scope);
            if (!revision)
                throw new CrudHttpError(404, { error: 'Revision not found' });
            if (parsed.data.templateKind === 'email') {
                const template = await findOneWithDecryption(em, MarketingEmailTemplate, { id: parsed.data.templateId, ...scope, deletedAt: null }, undefined, scope);
                if (!template)
                    throw new CrudHttpError(404, { error: 'Template not found' });
                const snapshot = revision.snapshotJson;
                if (typeof snapshot.name === 'string')
                    template.name = snapshot.name;
                if (snapshot.document && typeof snapshot.document === 'object')
                    template.document = snapshot.document as Record<string, unknown>;
            }
            else {
                const form = await findOneWithDecryption(em, MarketingForm, { id: parsed.data.templateId, ...scope }, undefined, scope);
                if (!form)
                    throw new CrudHttpError(404, { error: 'Form not found' });
                const snapshot = revision.snapshotJson;
                if (typeof snapshot.title === 'string')
                    form.title = snapshot.title;
                if (typeof snapshot.slug === 'string')
                    form.slug = snapshot.slug;
                if (Array.isArray(snapshot.fields))
                    form.fields = snapshot.fields as Record<string, unknown>[];
            }
            await em.flush();
            const created = await recordTemplateRevision(em, scope, {
                templateId: parsed.data.templateId,
                templateKind: parsed.data.templateKind,
                snapshot: revision.snapshotJson,
                changeSummary: `restored from v${revision.versionNumber}`,
                actorId: actorUserId(ctx),
                restoredFromVersion: revision.versionNumber,
            });
            return { id: created.id, versionNumber: created.versionNumber };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { id: result.id, versionNumber: result.versionNumber, tenantId: scope.tenantId, organizationId: scope.organizationId };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.templates.rollback',
            actionFallback: 'Restore template revision',
            resourceKind: 'marketing_automation.template_revision',
            resourceId: typeof input.templateId === 'string' ? input.templateId : scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<{
            before?: {
                id: string;
                tenantId: string;
                organizationId: string;
                snapshot: Record<string, unknown>;
            };
        }>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const template = await findOneWithDecryption(em, MarketingEmailTemplate, { id: before.id, tenantId: before.tenantId, organizationId: before.organizationId }, undefined, before);
            if (template && before.snapshot.document && typeof before.snapshot.document === 'object') {
                if (typeof before.snapshot.name === 'string')
                    template.name = before.snapshot.name;
                template.document = before.snapshot.document as Record<string, unknown>;
                await em.flush();
            }
        });
    },
    async redo({ input, ctx }) {
        return rollbackTemplate.execute(input, ctx);
    },
};
const healthFix: CommandHandler<Record<string, unknown>, {
    ok: true;
    action: string;
}> = {
    id: 'marketing_automation.health.fix',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: scope.organizationId, ...scope, action: raw.action ?? null } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = healthFixSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            if (parsed.data.action === 'enable_strict_pke_defaults') {
                const service = ctx.container.resolve<{
                    setValue: (m: string, n: string, v: unknown, s?: unknown) => Promise<unknown>;
                }>('moduleConfigService');
                await service.setValue('marketing_automation', UNRECORDED_CONSENT_CONFIG, false, scope);
                await service.setValue('marketing_automation', CONSENT_POLICY_VERSION_CONFIG, CONSENT_POLICY_VERSION, scope);
            }
            if (parsed.data.action === 'reregister_schedules') {
                await ensureSchedules({
                    container: ctx.container as unknown as {
                        resolve: (name: string) => unknown;
                        hasRegistration?: (name: string) => boolean;
                    },
                    tenantId: scope.tenantId,
                    organizationId: scope.organizationId,
                });
            }
            if (parsed.data.action === 'test_queue_ping') {
                await em.execute('select 1');
            }
            clearHealthCache(scope);
            return { ok: true as const, action: parsed.data.action };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { id: scope.organizationId, ...scope, action: result.action };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.health.fix',
            actionFallback: 'Apply production readiness fix',
            resourceKind: 'marketing_automation.health',
            resourceId: scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<{
            before?: {
                action?: string;
            };
        }>(logEntry)?.before;
        if (before?.action !== 'enable_strict_pke_defaults')
            return;
        const scope = requireMarketingScope(ctx, before);
        await withMarketingCommandWrite(ctx, async () => {
            const service = ctx.container.resolve<{
                setValue: (m: string, n: string, v: unknown, s?: unknown) => Promise<unknown>;
            }>('moduleConfigService');
            await service.setValue('marketing_automation', UNRECORDED_CONSENT_CONFIG, true, scope);
        });
    },
    async redo({ input, ctx }) {
        return healthFix.execute(input, ctx);
    },
};
const updateQuietHours: CommandHandler<Record<string, unknown>, TimezoneSettings> = {
    id: 'marketing_automation.settings.update_quiet_hours',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const before = await loadTimezoneSettings(ctx.container, scope);
        return { before: { id: scope.organizationId, ...scope, settings: before } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = quietHoursSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async () => saveTimezoneSettings(ctx.container, scope, {
            defaultTimeZone: parsed.data.defaultTimeZone,
            brandTimeZone: parsed.data.brandTimeZone ?? null,
            quietHoursStart: parsed.data.quietHoursStart,
            quietHoursEnd: parsed.data.quietHoursEnd,
            quietHoursAction: parsed.data.quietHoursAction,
        }));
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { id: scope.organizationId, ...scope, settings: result };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.settings.quiet_hours',
            actionFallback: 'Update quiet hours and timezone',
            resourceKind: 'marketing_automation.quiet_hours',
            resourceId: scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<{
            before?: {
                tenantId: string;
                organizationId: string;
                settings?: TimezoneSettings;
            };
        }>(logEntry)?.before;
        if (!before?.settings)
            return;
        await withMarketingCommandWrite(ctx, async () => {
            await saveTimezoneSettings(ctx.container, before, before.settings ?? DEFAULT_TIMEZONE_SETTINGS);
        });
    },
    async redo({ input, ctx }) {
        return updateQuietHours.execute(input, ctx);
    },
};
registerCommand(replayDeadLetters);
registerCommand(dismissDeadLetters);
registerCommand(reverifyWebhook);
registerCommand(rollbackTemplate);
registerCommand(healthFix);
registerCommand(updateQuietHours);
