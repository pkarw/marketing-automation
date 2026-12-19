import type { EntityManager } from "@mikro-orm/postgresql";
import type { CommandHandler, CommandRuntimeContext } from "@open-mercato/shared/lib/commands";
import type { CommandLogMetadata, CommandUndoLogEntry } from "@open-mercato/shared/lib/commands/types";
import { extractUndoPayload, type UndoPayload } from "@open-mercato/shared/lib/commands/undo";
import { deferAfterTransactionCommit } from "@open-mercato/shared/lib/db/afterCommit";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { resolveTranslations } from "@open-mercato/shared/lib/i18n/server";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { markPrimarySticky } from "@open-mercato/shared/lib/db/read-routing";
export type MarketingScope = {
    tenantId: string;
    organizationId: string;
};
export type MarketingSnapshot = Record<string, unknown> & {
    id: string;
    tenantId: string;
    organizationId: string;
};
export type MarketingUndoPayload<T extends MarketingSnapshot = MarketingSnapshot> = UndoPayload<T> & {
    members?: unknown;
};
/**
 * Tenant + organization for a command write.
 *
 * Request callers take scope from `ctx.auth`. System actors (AI tools) may carry it on the input,
 * matching the existing campaign/list/form command pattern.
 */
export function requireMarketingScope(ctx: {
    auth?: {
        tenantId?: string | null;
        orgId?: string | null;
    } | null;
    systemActor?: boolean;
}, rawInput?: unknown, missing = 'A tenant and an organization are required'): MarketingScope {
    let tenantId = ctx.auth?.tenantId ?? null;
    let organizationId = ctx.auth?.orgId ?? null;
    if ((!tenantId || !organizationId) && ctx.systemActor === true && rawInput && typeof rawInput === 'object') {
        const carried = rawInput as {
            tenantId?: unknown;
            organizationId?: unknown;
        };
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
export function commandEm(ctx: CommandRuntimeContext): EntityManager {
    if (ctx.transactionalEm)
        return ctx.transactionalEm;
    return ctx.container.resolve<EntityManager>('em').fork();
}
/**
 * Run a command write on the CommandBus transaction when one is open, otherwise in
 * `em.transactional` on a forked EntityManager.
 *
 * `atomicReplay: true` handlers MUST reuse `ctx.transactionalEm` so undo/redo share the
 * bus transaction with the ActionLog transition.
 */
export async function withMarketingCommandWrite<T>(ctx: CommandRuntimeContext, write: (em: EntityManager) => Promise<T>): Promise<T> {
    const finish = async (result: T): Promise<T> => {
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
    const em = ctx.container.resolve<EntityManager>('em').fork();
    return finish(await em.transactional(async (tx) => {
        await ctx.beforeTransactionalWrite?.(tx);
        return write(tx);
    }));
}
export async function deferMarketingSideEffect(em: EntityManager, notify: () => Promise<void> | void): Promise<void> {
    await deferAfterTransactionCommit(em, async () => {
        await notify();
    });
}
export function iso(value: Date | string | null | undefined): string | null {
    if (!value)
        return null;
    if (value instanceof Date)
        return value.toISOString();
    return String(value);
}
export function snapshotRecord(row: Record<string, unknown> & {
    id: string;
    tenantId: string;
    organizationId: string;
}, fields: string[]): MarketingSnapshot {
    const snapshot: MarketingSnapshot = {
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
export async function loadScopedRow<T extends {
    id: string;
}>(em: EntityManager, entity: {
    new (): T;
}, id: string, scope: MarketingScope, extra: Record<string, unknown> = {}): Promise<T | null> {
    return findOneWithDecryption(em, entity, { id, ...scope, ...extra }, undefined, scope);
}
export async function loadScopedRows<T>(em: EntityManager, entity: {
    new (): T;
}, where: Record<string, unknown>, scope: MarketingScope): Promise<T[]> {
    return findWithDecryption(em, entity, where, undefined, scope);
}
export async function marketingActionLabel(key: string, fallback: string): Promise<string> {
    try {
        const { translate } = await resolveTranslations();
        return translate(key, fallback);
    }
    catch {
        return fallback;
    }
}
export async function buildMarketingLog(args: {
    actionKey: string;
    actionFallback: string;
    resourceKind: string;
    resourceId: string;
    tenantId: string;
    organizationId: string;
    snapshotBefore?: unknown;
    snapshotAfter?: unknown;
    changes?: Record<string, unknown> | null;
    undo: unknown;
}): Promise<CommandLogMetadata> {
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
export function readUndoPayload<T>(logEntry: CommandUndoLogEntry): T | null {
    return extractUndoPayload<T>(logEntry);
}
export function restoreDates<T extends Record<string, unknown>>(snapshot: T, fields: string[]): T {
    const next = { ...snapshot };
    for (const field of fields) {
        const value = next[field];
        if (typeof value === 'string' && value) {
            const parsed = new Date(value);
            if (!Number.isNaN(parsed.getTime()))
                (next as Record<string, unknown>)[field] = parsed;
        }
    }
    return next;
}
type UndoableHandler<TInput, TResult> = CommandHandler<TInput, TResult> & {
    atomicReplay: true;
};
/**
 * Attach the Open Mercato v0.12 undo contract to a handler that already implements execute.
 * Callers still own prepare/captureAfter/buildLog/undo/redo; this only stamps `atomicReplay`.
 */
export function withAtomicReplay<TInput, TResult>(handler: CommandHandler<TInput, TResult>): UndoableHandler<TInput, TResult> {
    return { ...handler, atomicReplay: true };
}
export function invalidMarketingPayload(message = 'Invalid payload'): never {
    throw new CrudHttpError(400, { error: message, code: 'marketing_automation.validation.invalidPayload' });
}
export function actorUserId(ctx: {
    auth?: {
        sub?: string | null;
    } | null;
}): string {
    return ctx.auth?.sub ?? '00000000-0000-4000-8000-000000000000';
}
