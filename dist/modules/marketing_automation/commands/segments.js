import { UniqueConstraintViolationException } from "@mikro-orm/core";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { enforceCommandOptimisticLockWithGuards } from "@open-mercato/shared/lib/crud/optimistic-lock-command";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingSegment } from "../data/entities.js";
import { segmentCreateSchema, segmentUpdateSchema } from "../data/validators.js";
import { isSelfReferentialSegment, isValidSegmentSlug, slugifySegmentName } from "../lib/engine/segment-expression.js";
import { enqueueSegmentAction } from "../lib/queue.js";
import { buildMarketingLog, commandEm, deferMarketingSideEffect, readUndoPayload, requireMarketingScope, snapshotRecord, withMarketingCommandWrite, } from "./shared.js";
function segmentSnapshot(row) {
    return {
        ...snapshotRecord(row, [
            'slug', 'name', 'description', 'expression', 'origin', 'reviewedAt', 'deletedAt', 'createdAt', 'updatedAt',
        ]),
        slug: row.slug,
        name: row.name,
        description: row.description ?? null,
        expression: (row.expression ?? null),
        origin: row.origin ?? null,
        reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
        deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    };
}
async function restoreSegment(em, snapshot) {
    const scope = { tenantId: snapshot.tenantId, organizationId: snapshot.organizationId };
    let row = await findOneWithDecryption(em, MarketingSegment, { id: snapshot.id, ...scope }, undefined, scope);
    if (!row) {
        row = em.create(MarketingSegment, { id: snapshot.id, ...scope, slug: snapshot.slug, name: snapshot.name });
        em.persist(row);
    }
    row.slug = snapshot.slug;
    row.name = snapshot.name;
    row.description = snapshot.description;
    row.expression = snapshot.expression;
    row.origin = snapshot.origin ?? null;
    row.reviewedAt = snapshot.reviewedAt ? new Date(snapshot.reviewedAt) : null;
    row.deletedAt = snapshot.deletedAt ? new Date(snapshot.deletedAt) : null;
    await em.flush();
    return row;
}
const SLUG_INSERT_ATTEMPTS = 5;
const createSegment = {
    id: 'marketing_automation.segments.create',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = segmentCreateSchema.safeParse(raw);
        if (!parsed.success) {
            const issue = parsed.error.issues[0];
            throw new CrudHttpError(400, {
                error: issue ? `${issue.path.join('.') || 'payload'}: ${issue.message}` : 'Invalid payload',
                code: 'marketing_automation.validation.invalidPayload',
            });
        }
        if (isSelfReferentialSegment(parsed.data.expression)) {
            throw new CrudHttpError(400, { error: 'A segment cannot be defined in terms of segments', code: 'marketing_automation.errors.segmentSelfReference' });
        }
        return withMarketingCommandWrite(ctx, async (em) => {
            const base = slugifySegmentName(parsed.data.name);
            let slug = base;
            let stillTaken = false;
            for (let attempt = 2; attempt <= 50; attempt += 1) {
                const taken = await findOneWithDecryption(em, MarketingSegment, { ...scope, slug, deletedAt: null }, undefined, scope);
                if (!taken) {
                    stillTaken = false;
                    break;
                }
                stillTaken = true;
                const suffix = `-${attempt}`;
                slug = `${base.slice(0, 64 - suffix.length)}${suffix}`;
            }
            if (stillTaken || !isValidSegmentSlug(slug)) {
                throw new CrudHttpError(400, {
                    error: stillTaken ? 'Too many segments share this name — please give it a more distinct one' : 'The name does not produce a usable reference',
                    code: 'marketing_automation.errors.segmentSlug',
                });
            }
            let candidate = slug;
            for (let attempt = 0; attempt < SLUG_INSERT_ATTEMPTS; attempt += 1) {
                const requestedOrigin = raw.origin === 'ai' || raw.origin === 'mcp' ? raw.origin : null;
                const segment = em.create(MarketingSegment, {
                    ...scope,
                    slug: candidate,
                    name: parsed.data.name,
                    description: parsed.data.description ?? null,
                    expression: (parsed.data.expression ?? null),
                    ...(requestedOrigin ? { origin: requestedOrigin } : {}),
                });
                try {
                    em.persist(segment);
                    await em.flush();
                    return {
                        id: segment.id,
                        slug: segment.slug,
                        name: segment.name,
                        description: segment.description ?? null,
                        expression: segment.expression ?? null,
                        updatedAt: segment.updatedAt.toISOString(),
                        origin: segment.origin ?? null,
                        reviewedAt: segment.reviewedAt ? segment.reviewedAt.toISOString() : null,
                    };
                }
                catch (error) {
                    if (!(error instanceof UniqueConstraintViolationException))
                        throw error;
                    em.clear();
                    const suffix = `-${attempt + 2}`;
                    candidate = `${base.slice(0, 64 - suffix.length)}${suffix}`;
                }
            }
            throw new CrudHttpError(400, {
                error: 'Too many segments share this name — please give it a more distinct one',
                code: 'marketing_automation.errors.segmentSlug',
            });
        });
    },
    async captureAfter(_input, result, ctx) {
        const scope = requireMarketingScope(ctx, _input);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingSegment, { id: String(result.id), ...scope }, undefined, scope);
        return row ? segmentSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.segments.create',
            actionFallback: 'Create segment',
            resourceKind: 'marketing_automation.segment',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotAfter: after,
            undo: { after },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload(logEntry)?.after;
        if (!after)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingSegment, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row)
                return;
            row.deletedAt = new Date();
            await em.flush();
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo segment create without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreSegment(em, { ...after, deletedAt: null });
        });
        return { id: after.id };
    },
};
const updateSegment = {
    id: 'marketing_automation.segments.update',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingSegment, { id, ...scope, deletedAt: null }, undefined, scope);
        return { before: row ? segmentSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = segmentUpdateSchema.safeParse(raw);
        if (!parsed.success) {
            const issue = parsed.error.issues[0];
            throw new CrudHttpError(400, {
                error: issue ? `${issue.path.join('.') || 'payload'}: ${issue.message}` : 'Invalid payload',
                code: 'marketing_automation.validation.invalidPayload',
            });
        }
        if (parsed.data.expression !== undefined && isSelfReferentialSegment(parsed.data.expression)) {
            throw new CrudHttpError(400, { error: 'A segment cannot be defined in terms of segments', code: 'marketing_automation.errors.segmentSelfReference' });
        }
        const id = typeof raw.id === 'string' ? raw.id : '';
        return withMarketingCommandWrite(ctx, async (em) => {
            const segment = await findOneWithDecryption(em, MarketingSegment, { id, ...scope, deletedAt: null }, undefined, scope);
            if (!segment)
                throw new CrudHttpError(404, { error: 'Not found' });
            await enforceCommandOptimisticLockWithGuards(ctx.container, {
                resourceKind: 'marketing_automation.segment',
                resourceId: segment.id,
                current: segment.updatedAt,
                expected: parsed.data.updatedAt,
                request: ctx.request ?? null,
            });
            if (parsed.data.name !== undefined)
                segment.name = parsed.data.name;
            if (parsed.data.description !== undefined)
                segment.description = parsed.data.description;
            if (parsed.data.expression !== undefined) {
                segment.expression = (parsed.data.expression ?? null);
            }
            await em.flush();
            return {
                id: segment.id,
                slug: segment.slug,
                name: segment.name,
                description: segment.description ?? null,
                expression: segment.expression ?? null,
                updatedAt: segment.updatedAt.toISOString(),
            };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingSegment, { id: String(result.id), ...scope }, undefined, scope);
        return row ? segmentSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.segments.update',
            actionFallback: 'Update segment',
            resourceKind: 'marketing_automation.segment',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreSegment(em, before);
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo segment update without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreSegment(em, after);
        });
        return { id: after.id };
    },
};
const deleteSegment = {
    id: 'marketing_automation.segments.delete',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingSegment, { id: raw.id, ...scope, deletedAt: null }, undefined, scope);
        return { before: row ? segmentSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return withMarketingCommandWrite(ctx, async (em) => {
            const segment = await findOneWithDecryption(em, MarketingSegment, { id: raw.id, ...scope, deletedAt: null }, undefined, scope);
            if (!segment)
                throw new CrudHttpError(404, { error: 'Not found' });
            await enforceCommandOptimisticLockWithGuards(ctx.container, {
                resourceKind: 'marketing_automation.segment',
                resourceId: segment.id,
                current: segment.updatedAt,
                expected: undefined,
                request: ctx.request ?? null,
            });
            segment.deletedAt = new Date();
            await em.flush();
            return { ok: true };
        });
    },
    async buildLog({ snapshots }) {
        const before = snapshots.before;
        if (!before)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.segments.delete',
            actionFallback: 'Delete segment',
            resourceKind: 'marketing_automation.segment',
            resourceId: before.id,
            tenantId: before.tenantId,
            organizationId: before.organizationId,
            snapshotBefore: before,
            undo: { before },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreSegment(em, { ...before, deletedAt: null });
        });
    },
    async redo({ input, ctx }) {
        return deleteSegment.execute(input, ctx);
    },
};
const runSegmentAction = {
    id: 'marketing_automation.segments.run_action',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const segmentId = typeof raw.segmentId === 'string' ? raw.segmentId : '';
        const action = raw.action;
        return withMarketingCommandWrite(ctx, async (em) => {
            const segment = await findOneWithDecryption(em, MarketingSegment, { id: segmentId, ...scope, deletedAt: null }, undefined, scope);
            if (!segment)
                throw new CrudHttpError(404, { error: 'Not found' });
            let progress;
            try {
                progress = ctx.container.resolve('progressService');
            }
            catch {
                throw new CrudHttpError(503, { error: 'Progress tracking is not available in this installation', code: 'marketing_automation.errors.progressUnavailable' });
            }
            const actorId = typeof ctx.auth?.sub === 'string' ? ctx.auth.sub : null;
            const kind = action?.kind;
            const job = await progress.createJob({
                jobType: 'marketing_automation.segment_action',
                name: kind === 'add_tag' ? `Tag members of ${segment.name}` : `Award points to members of ${segment.name}`,
                description: `Segment ${segment.slug}`,
                totalCount: 0,
                cancellable: true,
                meta: { segmentId: segment.id, action: kind },
            }, { tenantId: scope.tenantId, organizationId: scope.organizationId, userId: actorId });
            await deferMarketingSideEffect(em, () => enqueueSegmentAction({
                scope,
                segmentId: segment.id,
                progressJobId: job.id,
                actorId,
                action: action,
            }));
            return { ok: true, progressJobId: job.id };
        });
    },
    async buildLog({ result, ctx }) {
        const scope = requireMarketingScope(ctx, {});
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.segments.run_action',
            actionFallback: 'Run segment action',
            resourceKind: 'marketing_automation.segment_action',
            resourceId: result.progressJobId,
            tenantId: ctx.auth?.tenantId ?? scope.tenantId,
            organizationId: ctx.auth?.orgId ?? scope.organizationId,
            snapshotAfter: result,
            undo: { after: result },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload(logEntry)?.after;
        if (!after?.progressJobId)
            return;
        try {
            const progress = ctx.container.resolve('progressService');
            const scope = requireMarketingScope(ctx, {});
            await progress.cancelJob(after.progressJobId, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                userId: typeof ctx.auth?.sub === 'string' ? ctx.auth.sub : null,
            });
        }
        catch {
            // Best-effort: a finished job cannot be recalled, and the ActionLog still records the undo attempt.
        }
    },
};
registerCommand(createSegment);
registerCommand(updateSegment);
registerCommand(deleteSegment);
registerCommand(runSegmentAction);
