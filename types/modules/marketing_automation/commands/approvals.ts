import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingApprovalComment, MarketingCampaign, MarketingCampaignApproval, } from "../data/entities.js";
import { buildCampaignPreflight, maybeCreateWorkflowTask, notifyReviewer, readReviewSettings, reviewApproval, submitForReview, } from "../lib/approvals.js";
import { canApprove } from "../lib/engine/preflight.js";
import { actorUserId, buildMarketingLog, commandEm, deferMarketingSideEffect, invalidMarketingPayload, readUndoPayload, requireMarketingScope, withMarketingCommandWrite, type MarketingSnapshot, type MarketingUndoPayload, } from "./shared.js";
type ApprovalSnapshot = MarketingSnapshot & {
    resourceType: string;
    resourceId: string;
    revisionId: string;
    status: string;
    submittedBy: string | null;
    submittedAt: string | null;
    reviewedBy: string | null;
    reviewedAt: string | null;
    workflowTaskId: string | null;
};
function approvalSnapshot(row: MarketingCampaignApproval): ApprovalSnapshot {
    return {
        id: row.id,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
        resourceType: row.resourceType,
        resourceId: row.resourceId,
        revisionId: row.revisionId,
        status: row.status,
        submittedBy: row.submittedBy ?? null,
        submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
        reviewedBy: row.reviewedBy ?? null,
        reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
        workflowTaskId: row.workflowTaskId ?? null,
    };
}
async function restoreApproval(em: EntityManager, snapshot: ApprovalSnapshot) {
    const scope = { tenantId: snapshot.tenantId, organizationId: snapshot.organizationId };
    let row = await findOneWithDecryption(em, MarketingCampaignApproval, { id: snapshot.id, ...scope }, undefined, scope);
    if (!row) {
        row = em.create(MarketingCampaignApproval, {
            id: snapshot.id,
            ...scope,
            resourceType: snapshot.resourceType as 'campaign' | 'form',
            resourceId: snapshot.resourceId,
            revisionId: snapshot.revisionId,
            status: snapshot.status as MarketingCampaignApproval['status'],
        });
        em.persist(row);
    }
    row.status = snapshot.status as MarketingCampaignApproval['status'];
    row.revisionId = snapshot.revisionId;
    row.submittedBy = snapshot.submittedBy;
    row.submittedAt = snapshot.submittedAt ? new Date(snapshot.submittedAt) : row.submittedAt;
    row.reviewedBy = snapshot.reviewedBy;
    row.reviewedAt = snapshot.reviewedAt ? new Date(snapshot.reviewedAt) : null;
    row.workflowTaskId = snapshot.workflowTaskId;
    await em.flush();
    return row;
}
function asHttp(error: unknown): never {
    const status = typeof error === 'object' && error && 'status' in error ? Number((error as {
        status?: number;
    }).status) : 409;
    const code = typeof error === 'object' && error && 'code' in error ? String((error as {
        code?: string;
    }).code) : undefined;
    throw new CrudHttpError(status || 409, {
        error: error instanceof Error ? error.message : 'Conflict',
        ...(code ? { code } : {}),
    });
}
const submitSchema = z.object({
    resourceType: z.enum(['campaign', 'form']),
    resourceId: z.string().uuid(),
    comment: z.string().trim().max(2000).optional(),
});
const submitApproval: CommandHandler<Record<string, unknown>, {
    id: string;
    status: string;
    reviewUrl: string;
}> = {
    id: 'marketing_automation.approvals.submit',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = submitSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        const submittedBy = typeof raw.submittedBy === 'string' ? raw.submittedBy : actorUserId(ctx);
        return withMarketingCommandWrite(ctx, async (em) => {
            const tx = em;
            {
                if (parsed.data.resourceType === 'campaign') {
                    const campaign = await findOneWithDecryption(tx, MarketingCampaign, { id: parsed.data.resourceId, ...scope, deletedAt: null }, undefined, scope);
                    if (!campaign)
                        throw new CrudHttpError(404, { error: 'Not found' });
                    const guardrails = await buildCampaignPreflight(tx, scope, campaign, new Date());
                    if (guardrails.blockers.length > 0) {
                        throw new CrudHttpError(409, { error: 'Pre-flight blockers', code: 'marketing_automation.approvals.blocked', guardrails });
                    }
                }
                let approval;
                try {
                    approval = await submitForReview(tx, scope, {
                        resourceType: parsed.data.resourceType,
                        resourceId: parsed.data.resourceId,
                        submittedBy,
                        comment: parsed.data.comment,
                        now: new Date(),
                    });
                }
                catch (error) {
                    asHttp(error);
                }
                const settings = await readReviewSettings(ctx.container, scope);
                approval.workflowTaskId = await maybeCreateWorkflowTask(tx, settings.workflowsBridge);
                await tx.flush();
                await deferMarketingSideEffect(tx, async () => {
                    await notifyReviewer(ctx.container, tx, {
                        recipientUserId: submittedBy,
                        title: 'Campaign submitted for review',
                        body: 'A revision is waiting in the approval queue.',
                        href: `/backend/marketing/approvals/${approval.id}`,
                    });
                });
                return { id: approval.id, status: approval.status, reviewUrl: `/backend/marketing/approvals/${approval.id}` };
            }
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingCampaignApproval, { id: result.id, ...scope }, undefined, scope);
        return row ? approvalSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as ApprovalSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.approvals.submit',
            actionFallback: 'Submit for review',
            resourceKind: 'marketing_automation.approval',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotAfter: after,
            undo: { after },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<ApprovalSnapshot>>(logEntry)?.after;
        if (!after)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingCampaignApproval, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row)
                return;
            row.status = 'draft';
            row.reviewedBy = null;
            row.reviewedAt = null;
            await em.flush();
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<ApprovalSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo approval submit without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => { await restoreApproval(em, after); });
        return { id: after.id, status: after.status, reviewUrl: `/backend/marketing/approvals/${after.id}` };
    },
};
const approveSchema = z.object({
    id: z.string().uuid(),
    acknowledgedWarnings: z.boolean().optional(),
    comment: z.string().optional(),
});
const approveApproval: CommandHandler<Record<string, unknown>, {
    id: string;
    status: string;
}> = {
    id: 'marketing_automation.approvals.approve',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingCampaignApproval, { id, ...scope }, undefined, scope);
        return { before: row ? approvalSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = approveSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        const reviewerId = typeof raw.reviewerId === 'string' ? raw.reviewerId : actorUserId(ctx);
        return withMarketingCommandWrite(ctx, async (em) => {
            const tx = em;
            {
                const approval = await findOneWithDecryption(tx, MarketingCampaignApproval, { id: parsed.data.id, ...scope }, undefined, scope);
                if (!approval)
                    throw new CrudHttpError(404, { error: 'Not found' });
                if (approval.resourceType === 'campaign') {
                    const campaign = await findOneWithDecryption(tx, MarketingCampaign, { id: approval.resourceId, ...scope }, undefined, scope);
                    if (campaign) {
                        const guardrails = await buildCampaignPreflight(tx, scope, campaign, new Date());
                        if (!canApprove(guardrails, parsed.data.acknowledgedWarnings === true)) {
                            throw new CrudHttpError(409, { error: 'Guardrails block approval', guardrails });
                        }
                    }
                }
                try {
                    const updated = await reviewApproval(tx, ctx.container, scope, {
                        approvalId: parsed.data.id,
                        reviewerId,
                        decision: 'approve',
                        comment: parsed.data.comment,
                        acknowledgedWarnings: parsed.data.acknowledgedWarnings,
                        now: new Date(),
                    });
                    await deferMarketingSideEffect(tx, async () => {
                        await notifyReviewer(ctx.container, tx, {
                            recipientUserId: updated.submittedBy ?? null,
                            title: 'Revision approved',
                            body: 'Your campaign revision was approved.',
                            href: `/backend/marketing/approvals/${updated.id}`,
                        });
                    });
                    return { id: updated.id, status: updated.status };
                }
                catch (error) {
                    asHttp(error);
                }
            }
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingCampaignApproval, { id: result.id, ...scope }, undefined, scope);
        return row ? approvalSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as ApprovalSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.approvals.approve',
            actionFallback: 'Approve revision',
            resourceKind: 'marketing_automation.approval',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<ApprovalSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => { await restoreApproval(em, before); });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<ApprovalSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo approval without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => { await restoreApproval(em, after); });
        return { id: after.id, status: after.status };
    },
};
const requestChangesSchema = z.object({
    id: z.string().uuid(),
    comment: z.string().trim().min(1).max(4000),
});
const requestChanges: CommandHandler<Record<string, unknown>, {
    id: string;
    status: string;
}> = {
    id: 'marketing_automation.approvals.request_changes',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingCampaignApproval, { id, ...scope }, undefined, scope);
        return { before: row ? approvalSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = requestChangesSchema.safeParse(raw);
        if (!parsed.success)
            throw new CrudHttpError(400, { error: 'A comment is required', code: 'marketing_automation.approvals.request_changes.comment_required' });
        const reviewerId = typeof raw.reviewerId === 'string' ? raw.reviewerId : actorUserId(ctx);
        return withMarketingCommandWrite(ctx, async (em) => {
            const tx = em;
            {
                try {
                    const updated = await reviewApproval(tx, ctx.container, scope, {
                        approvalId: parsed.data.id,
                        reviewerId,
                        decision: 'request_changes',
                        comment: parsed.data.comment,
                        now: new Date(),
                    });
                    await deferMarketingSideEffect(tx, async () => {
                        await notifyReviewer(ctx.container, tx, {
                            recipientUserId: updated.submittedBy ?? null,
                            title: 'Changes requested',
                            body: parsed.data.comment,
                            href: `/backend/marketing/approvals/${updated.id}`,
                        });
                    });
                    return { id: updated.id, status: updated.status };
                }
                catch (error) {
                    asHttp(error);
                }
            }
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingCampaignApproval, { id: result.id, ...scope }, undefined, scope);
        return row ? approvalSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as ApprovalSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.approvals.request_changes',
            actionFallback: 'Request approval changes',
            resourceKind: 'marketing_automation.approval',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<ApprovalSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => { await restoreApproval(em, before); });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<ApprovalSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo request-changes without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => { await restoreApproval(em, after); });
        return { id: after.id, status: after.status };
    },
};
const commentSchema = z.object({
    id: z.string().uuid(),
    body: z.string().trim().min(1).max(4000),
    targetStepId: z.string().max(80).optional(),
});
const addComment: CommandHandler<Record<string, unknown>, {
    id: string;
}> = {
    id: 'marketing_automation.approvals.comment',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = commentSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        const authorId = typeof raw.authorId === 'string' ? raw.authorId : actorUserId(ctx);
        return withMarketingCommandWrite(ctx, async (em) => {
            const approval = await findOneWithDecryption(em, MarketingCampaignApproval, { id: parsed.data.id, ...scope }, undefined, scope);
            if (!approval)
                throw new CrudHttpError(404, { error: 'Not found' });
            const comment = em.create(MarketingApprovalComment, {
                ...scope,
                approvalId: approval.id,
                authorId,
                body: parsed.data.body,
                targetStepId: parsed.data.targetStepId ?? null,
            });
            em.persist(comment);
            await em.flush();
            return { id: comment.id };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingApprovalComment, { id: result.id, ...scope }, undefined, scope);
        return row ? { id: row.id, tenantId: row.tenantId, organizationId: row.organizationId, approvalId: row.approvalId, body: row.body } : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as {
            id: string;
            tenantId: string;
            organizationId: string;
        } | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.approvals.comment',
            actionFallback: 'Comment on approval',
            resourceKind: 'marketing_automation.approval_comment',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotAfter: after,
            undo: { after },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload<{
            after?: {
                id: string;
                tenantId: string;
                organizationId: string;
            };
        }>(logEntry)?.after;
        if (!after)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingApprovalComment, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row)
                return;
            em.remove(row);
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return addComment.execute(input, ctx);
    },
};
registerCommand(submitApproval);
registerCommand(approveApproval);
registerCommand(requestChanges);
registerCommand(addComment);
