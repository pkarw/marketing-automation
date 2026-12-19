import { z } from "zod";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { findPeopleByAddresses } from "@open-mercato/core/modules/customers/lib/findPeopleByAddresses";
import { CustomerEntity } from "@open-mercato/core/modules/customers/data/entities";
import { MarketingConsent } from "../data/entities.js";
import { loadConsentState, recordConsent } from "../lib/consent.js";
import { eraseSubjectData } from "../lib/gdpr.js";
import { generateAuditPack } from "../lib/audit-pack.js";
import { withMarketingXactLock } from "../lib/concurrency.js";
import { actorUserId, buildMarketingLog, commandEm, invalidMarketingPayload, readUndoPayload, requireMarketingScope, withMarketingCommandWrite, } from "./shared.js";
const updateSchema = z.object({
    customerId: z.string().uuid(),
    channel: z.literal('email'),
    state: z.enum(['subscribed', 'unsubscribed']),
    reason: z.string().trim().min(1).max(200),
});
const updateConsent: CommandHandler<Record<string, unknown>, {
    channel: string;
    state: string | null;
}> = {
    id: 'marketing_automation.consent.update',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const customerId = typeof raw.customerId === 'string' ? raw.customerId : '';
        const state = await loadConsentState(commandEm(ctx), customerId, scope, 'email');
        return { before: { id: customerId, ...scope, state } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = updateSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const customer = await findOneWithDecryption(em, CustomerEntity, { id: parsed.data.customerId, ...scope, deletedAt: null }, undefined, scope);
            if (!customer)
                throw new CrudHttpError(404, { error: 'Not found' });
            await recordConsent(em, {
                scope,
                subjectEntityId: parsed.data.customerId,
                channel: parsed.data.channel,
                state: parsed.data.state,
                reason: parsed.data.reason,
                source: 'operator',
                campaignId: null,
                now: new Date(),
            });
            return { channel: parsed.data.channel, state: await loadConsentState(em, parsed.data.customerId, scope, 'email') };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { id: String(raw.customerId ?? ''), ...scope, state: result.state };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.consent.update',
            actionFallback: 'Record consent decision',
            resourceKind: 'marketing_automation.consent',
            resourceId: String(input.customerId ?? scope.organizationId),
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after, input },
        });
    },
    async undo({ logEntry, ctx }) {
        const payload = readUndoPayload<{
            before?: {
                id: string;
                tenantId: string;
                organizationId: string;
                state: string | null;
            };
            input?: {
                channel?: 'email';
                reason?: string;
            };
        }>(logEntry);
        const before = payload?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            if (before.state !== 'subscribed' && before.state !== 'unsubscribed')
                return;
            await recordConsent(em, {
                scope: { tenantId: before.tenantId, organizationId: before.organizationId },
                subjectEntityId: before.id,
                channel: payload?.input?.channel ?? 'email',
                state: before.state,
                reason: `Undo: ${payload?.input?.reason ?? 'consent update'}`,
                source: 'operator',
                campaignId: null,
                now: new Date(),
            });
        });
    },
    async redo({ input, ctx }) {
        return updateConsent.execute(input, ctx);
    },
};
const importSchema = z.object({
    emails: z.array(z.string()).min(1),
    reason: z.string().trim().min(1).max(200),
    skipped: z.number().optional(),
    truncated: z.boolean().optional(),
});
const importConsent: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.consent.import',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = importSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const matches = await findPeopleByAddresses(em, parsed.data.emails, scope.tenantId, scope.organizationId);
            const byEmail = new Map(matches.map((person) => [person.email, person.id]));
            const matchedIds = [...byEmail.values()];
            const priorStates = new Map((await findWithDecryption(em, MarketingConsent, { ...scope, channel: 'email', subjectEntityId: { $in: matchedIds } }, undefined, scope))
                .map((record) => [record.subjectEntityId, record.state]));
            let suppressed = 0;
            let alreadySuppressed = 0;
            const unmatchedEmails: string[] = [];
            const now = new Date();
            const previous: Array<{
                subjectEntityId: string;
                state: string | null;
            }> = [];
            for (const email of parsed.data.emails) {
                const subjectEntityId = byEmail.get(email);
                if (!subjectEntityId) {
                    unmatchedEmails.push(email);
                    continue;
                }
                previous.push({ subjectEntityId, state: priorStates.get(subjectEntityId) ?? null });
                if (priorStates.get(subjectEntityId) === 'unsubscribed')
                    alreadySuppressed += 1;
                else
                    suppressed += 1;
                await recordConsent(em, {
                    scope,
                    subjectEntityId,
                    channel: 'email',
                    state: 'unsubscribed',
                    reason: parsed.data.reason,
                    source: 'operator',
                    campaignId: null,
                    now,
                });
            }
            await em.flush();
            return {
                suppressed,
                alreadySuppressed,
                unmatched: unmatchedEmails.length,
                unmatchedSample: unmatchedEmails.slice(0, 20),
                skipped: parsed.data.skipped ?? 0,
                truncated: parsed.data.truncated ?? false,
                previous,
            };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { id: scope.organizationId, ...scope, ...result };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.consent.import',
            actionFallback: 'Import suppression list',
            resourceKind: 'marketing_automation.consent_import',
            resourceId: scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotAfter: snapshots.after,
            undo: { after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload<{
            after?: {
                tenantId: string;
                organizationId: string;
                previous?: Array<{
                    subjectEntityId: string;
                    state: string | null;
                }>;
            };
        }>(logEntry)?.after;
        if (!after?.previous)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const scope = { tenantId: after.tenantId, organizationId: after.organizationId };
            for (const row of after.previous ?? []) {
                if (row.state !== 'subscribed' && row.state !== 'unsubscribed')
                    continue;
                await recordConsent(em, {
                    scope,
                    subjectEntityId: row.subjectEntityId,
                    channel: 'email',
                    state: row.state,
                    reason: 'Undo suppression import',
                    source: 'operator',
                    campaignId: null,
                    now: new Date(),
                });
            }
        });
    },
    async redo({ input, ctx }) {
        return importConsent.execute(input, ctx);
    },
};
const eraseSchema = z.object({
    customerId: z.string().uuid(),
    confirm: z.literal('erase'),
});
const eraseGdpr: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.gdpr.erase',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = eraseSchema.safeParse(raw);
        if (!parsed.success)
            throw new CrudHttpError(400, { error: 'Send {"confirm":"erase"} to erase this customer marketing data', code: 'marketing_automation.errors.eraseNotConfirmed' });
        return withMarketingCommandWrite(ctx, async (em) => {
            const customer = await findOneWithDecryption(em, CustomerEntity, { id: parsed.data.customerId, ...scope, deletedAt: null }, { fields: ['id'] }, scope);
            if (!customer)
                throw new CrudHttpError(404, { error: 'Not found' });
            return eraseSubjectData(em, parsed.data.customerId, scope, new Date()) as unknown as Record<string, unknown>;
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { id: String(raw.customerId ?? ''), ...scope, report: result };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.gdpr.erase',
            actionFallback: 'Erase customer marketing data',
            resourceKind: 'marketing_automation.gdpr_erasure',
            resourceId: String(input.customerId ?? scope.organizationId),
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotAfter: snapshots.after,
            undo: { after: snapshots.after, compensation: 'legal_erasure_irreversible' },
        });
    },
    async undo({ logEntry }) {
        // Legal erasure cannot restore PII. The ActionLog still records the compensation token.
        void logEntry;
    },
    async redo({ input, ctx }) {
        return eraseGdpr.execute(input, ctx);
    },
};
const exportSchema = z.object({
    scopeKind: z.enum(['subject', 'tenant']),
    subjectEntityId: z.string().uuid().nullable().optional(),
    format: z.enum(['zip', 'pdf']).default('zip'),
});
const exportPack: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.privacy.export',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = exportSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        if (parsed.data.scopeKind === 'subject' && !parsed.data.subjectEntityId)
            invalidMarketingPayload('Contact required');
        return withMarketingCommandWrite(ctx, async (em) => {
            return withMarketingXactLock(em, `privacy:export:${scope.tenantId}:${scope.organizationId}:${parsed.data.subjectEntityId ?? 'tenant'}`, async (tx) => {
                return generateAuditPack(tx, scope, {
                    ...parsed.data,
                    generatedBy: actorUserId(ctx),
                }) as unknown as Record<string, unknown>;
            });
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { id: String((result as {
                id?: string;
            }).id ?? scope.organizationId), ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        const after = snapshots.after as {
            id: string;
        } | undefined;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.privacy.export',
            actionFallback: 'Generate privacy audit pack',
            resourceKind: 'marketing_automation.privacy_export',
            resourceId: after?.id ?? scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotAfter: snapshots.after,
            undo: { after: snapshots.after, compensation: 'audit_export_retained' },
        });
    },
    async undo({ logEntry }) {
        // Audit packs are retained as legal evidence; undo records that compensation rather than deleting the pack.
        void logEntry;
    },
    async redo({ input, ctx }) {
        return exportPack.execute(input, ctx);
    },
};
registerCommand(updateConsent);
registerCommand(importConsent);
registerCommand(eraseGdpr);
registerCommand(exportPack);
