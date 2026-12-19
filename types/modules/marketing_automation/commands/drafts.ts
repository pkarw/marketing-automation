import { z } from "zod";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingCampaign, MarketingEmailTemplate, MarketingSegment } from "../data/entities.js";
import { buildMarketingLog, commandEm, invalidMarketingPayload, readUndoPayload, requireMarketingScope, withMarketingCommandWrite, } from "./shared.js";
const reviewSchema = z.object({
    kind: z.enum(['campaign', 'template', 'segment']),
    id: z.string().uuid(),
});
type ReviewSnapshot = {
    id: string;
    tenantId: string;
    organizationId: string;
    kind: 'campaign' | 'template' | 'segment';
    reviewedAt: string | null;
    isEnabled: boolean | null;
};
async function loadReviewRow(em: ReturnType<typeof commandEm>, scope: {
    tenantId: string;
    organizationId: string;
}, kind: ReviewSnapshot['kind'], id: string) {
    const where = { ...scope, id, deletedAt: null };
    if (kind === 'template')
        return findOneWithDecryption(em, MarketingEmailTemplate, where, undefined, scope);
    if (kind === 'segment')
        return findOneWithDecryption(em, MarketingSegment, where, undefined, scope);
    return findOneWithDecryption(em, MarketingCampaign, where, undefined, scope);
}
const reviewDraft: CommandHandler<Record<string, unknown>, {
    id: string;
    reviewedAt: string;
    isEnabled: boolean | null;
}> = {
    id: 'marketing_automation.drafts.review',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = reviewSchema.safeParse(raw);
        if (!parsed.success)
            return {};
        const row = await loadReviewRow(commandEm(ctx), scope, parsed.data.kind, parsed.data.id);
        if (!row)
            return {};
        return {
            before: {
                id: row.id,
                ...scope,
                kind: parsed.data.kind,
                reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
                isEnabled: parsed.data.kind === 'campaign' && 'isEnabled' in row ? row.isEnabled : null,
            } satisfies ReviewSnapshot,
        };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = reviewSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload('Invalid review');
        return withMarketingCommandWrite(ctx, async (em) => {
            const row = await loadReviewRow(em, scope, parsed.data.kind, parsed.data.id);
            if (!row)
                throw new CrudHttpError(404, { error: 'Not found' });
            const now = new Date();
            row.reviewedAt = now;
            await em.flush();
            const enabled = parsed.data.kind === 'campaign' && 'isEnabled' in row ? row.isEnabled : null;
            return { id: row.id, reviewedAt: now.toISOString(), isEnabled: enabled };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = reviewSchema.safeParse(raw);
        if (!parsed.success)
            return null;
        return {
            id: result.id,
            ...scope,
            kind: parsed.data.kind,
            reviewedAt: result.reviewedAt,
            isEnabled: result.isEnabled,
        };
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as ReviewSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.drafts.review',
            actionFallback: 'Mark draft reviewed',
            resourceKind: `marketing_automation.${after.kind}`,
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<{
            before?: ReviewSnapshot;
        }>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await loadReviewRow(em, { tenantId: before.tenantId, organizationId: before.organizationId }, before.kind, before.id);
            if (!row)
                return;
            row.reviewedAt = before.reviewedAt ? new Date(before.reviewedAt) : null;
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return reviewDraft.execute(input, ctx);
    },
};
registerCommand(reviewDraft);
