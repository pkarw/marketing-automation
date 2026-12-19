import { extractUndoPayload } from "@open-mercato/shared/lib/commands/undo";
import { deferAfterTransactionCommit } from "@open-mercato/shared/lib/db/afterCommit";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { resolveTranslations } from "@open-mercato/shared/lib/i18n/server";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { markPrimarySticky } from "@open-mercato/shared/lib/db/read-routing";
/**
 * Tenant + organization for a command write.
 *
 * Request callers take scope from `ctx.auth`. System actors (AI tools) may carry it on the input,
 * matching the existing campaign/list/form command pattern.
 */
export function requireMarketingScope(ctx, rawInput, missing = 'A tenant and an organization are required') {
    let tenantId = ctx.auth?.tenantId ?? null;
    let organizationId = ctx.auth?.orgId ?? null;
    if ((!tenantId || !organizationId) && ctx.systemActor === true && rawInput && typeof rawInput === 'object') {
        const carried = rawInput;
        if (!tenantId && typeof carried.tenantId === 'string' && carried.tenantId.trim())
            tenantId = carried.tenantId;
        if (!organizationId && typeof carried.organizationId === 'string' && carried.organizationId.trim()) {
            organizationId = carried.organizationId;
        }
    }
    if (!tenantId || !organizationId)
        throw new CrudHttpError(400, { error: missing });
    return { tenantId, organizationId };
}
export function commandEm(ctx) {
    if (ctx.transactionalEm)
        return ctx.transactionalEm;
    return ctx.container.resolve('em').fork();
}
/**
 * Run a command write on the CommandBus transaction when one is open, otherwise in
 * `em.transactional` on a forked EntityManager.
 *
 * `atomicReplay: true` handlers MUST reuse `ctx.transactionalEm` so undo/redo share the
 * bus transaction with the ActionLog transition.
 */
export async function withMarketingCommandWrite(ctx, write) {
    const finish = async (result) => {
        try {
            markPrimarySticky();
        }
        catch {
            // Read-routing is optional on hosts that have not enabled replicas.
        }
        return result;
    };
    if (ctx.transactionalEm) {
        await ctx.beforeTransactionalWrite?.(ctx.transactionalEm);
        return finish(await write(ctx.transactionalEm));
    }
    const em = ctx.container.resolve('em').fork();
    return finish(await em.transactional(async (tx) => {
        await ctx.beforeTransactionalWrite?.(tx);
        return write(tx);
    }));
}
export async function deferMarketingSideEffect(em, notify) {
    await deferAfterTransactionCommit(em, async () => {
        await notify();
    });
}
export function iso(value) {
    if (!value)
        return null;
    if (value instanceof Date)
        return value.toISOString();
    return String(value);
}
export function snapshotRecord(row, fields) {
    const snapshot = {
        id: row.id,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
    };
    for (const field of fields) {
        const value = row[field];
        snapshot[field] = value instanceof Date ? value.toISOString() : value ?? null;
    }
    return snapshot;
}
export async function loadScopedRow(em, entity, id, scope, extra = {}) {
    return findOneWithDecryption(em, entity, { id, ...scope, ...extra }, undefined, scope);
}
export async function loadScopedRows(em, entity, where, scope) {
    return findWithDecryption(em, entity, where, undefined, scope);
}
export async function marketingActionLabel(key, fallback) {
    try {
        const { translate } = await resolveTranslations();
        return translate(key, fallback);
    }
    catch {
        return fallback;
    }
}
export async function buildMarketingLog(args) {
    return {
        actionLabel: await marketingActionLabel(args.actionKey, args.actionFallback),
        resourceKind: args.resourceKind,
        resourceId: args.resourceId,
        tenantId: args.tenantId,
        organizationId: args.organizationId,
        snapshotBefore: args.snapshotBefore,
        snapshotAfter: args.snapshotAfter,
        changes: args.changes ?? null,
        payload: { undo: args.undo },
    };
}
export function readUndoPayload(logEntry) {
    return extractUndoPayload(logEntry);
}
export function restoreDates(snapshot, fields) {
    const next = { ...snapshot };
    for (const field of fields) {
        const value = next[field];
        if (typeof value === 'string' && value) {
            const parsed = new Date(value);
            if (!Number.isNaN(parsed.getTime()))
                next[field] = parsed;
        }
    }
    return next;
}
/**
 * Attach the Open Mercato v0.12 undo contract to a handler that already implements execute.
 * Callers still own prepare/captureAfter/buildLog/undo/redo; this only stamps `atomicReplay`.
 */
export function withAtomicReplay(handler) {
    return { ...handler, atomicReplay: true };
}
export function invalidMarketingPayload(message = 'Invalid payload') {
    throw new CrudHttpError(400, { error: message, code: 'marketing_automation.validation.invalidPayload' });
}
export function actorUserId(ctx) {
    return ctx.auth?.sub ?? '00000000-0000-4000-8000-000000000000';
}
