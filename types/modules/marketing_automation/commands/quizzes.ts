import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingQuizConfig } from "../data/entities.js";
import { upsertQuizDraft } from "../lib/quizzes.js";
import { buildMarketingLog, commandEm, invalidMarketingPayload, readUndoPayload, requireMarketingScope, withMarketingCommandWrite, type MarketingSnapshot, type MarketingUndoPayload, } from "./shared.js";
type QuizSnapshot = MarketingSnapshot & {
    title: string;
    slug: string;
    status: string;
    presentation: string;
    captureMode: string;
};
function quizSnapshot(row: MarketingQuizConfig): QuizSnapshot {
    return {
        id: row.id,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
        title: row.title,
        slug: row.slug,
        status: row.status,
        presentation: row.presentation,
        captureMode: row.captureMode,
    };
}
async function restoreQuiz(em: EntityManager, snapshot: QuizSnapshot) {
    const scope = { tenantId: snapshot.tenantId, organizationId: snapshot.organizationId };
    const row = await upsertQuizDraft(em, scope, {
        id: snapshot.id,
        title: snapshot.title,
        slug: snapshot.slug,
        status: snapshot.status as MarketingQuizConfig['status'],
        presentation: snapshot.presentation as MarketingQuizConfig['presentation'],
        captureMode: snapshot.captureMode as MarketingQuizConfig['captureMode'],
    });
    return row;
}
const createSchema = z.object({
    title: z.string().trim().min(1).max(160),
    slug: z.string().trim().min(1).max(80),
    presentation: z.enum(['inline', 'lp', 'popup', 'slide_in']).optional(),
    captureMode: z.enum(['required', 'optional']).optional(),
    templateKey: z.string().optional(),
    salesChannelId: z.string().uuid().nullable().optional(),
    status: z.enum(['draft', 'in_review', 'published', 'archived']).optional(),
});
const patchSchema = createSchema.partial().extend({
    id: z.string().uuid(),
    crmEntity: z.enum(['customers:person', 'customers:company']).optional(),
    overwritePolicy: z.enum(['fill_empty', 'always']).optional(),
    fieldMappings: z.array(z.record(z.string(), z.unknown())).optional(),
    recommendationRules: z.array(z.record(z.string(), z.unknown())).optional(),
    displayConfig: z.record(z.string(), z.unknown()).optional(),
    couponConfig: z.record(z.string(), z.unknown()).optional(),
    formId: z.string().uuid().nullable().optional(),
});
const createQuiz: CommandHandler<Record<string, unknown>, {
    id: string;
    status: string;
}> = {
    id: 'marketing_automation.quizzes.create',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = createSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const row = await upsertQuizDraft(em, scope, { ...parsed.data, status: parsed.data.status ?? 'draft' });
            return { id: row.id, status: row.status };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingQuizConfig, { id: result.id, ...scope }, undefined, scope);
        return row ? quizSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as QuizSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.quizzes.create',
            actionFallback: 'Create quiz',
            resourceKind: 'marketing_automation.quiz',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotAfter: after,
            undo: { after },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<QuizSnapshot>>(logEntry)?.after;
        if (!after)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingQuizConfig, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row)
                return;
            row.status = 'archived';
            await em.flush();
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<QuizSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo quiz create without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => { await restoreQuiz(em, after); });
        return { id: after.id, status: after.status };
    },
};
const updateQuiz: CommandHandler<Record<string, unknown>, {
    id: string;
    status: string;
}> = {
    id: 'marketing_automation.quizzes.update',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingQuizConfig, { id, ...scope }, undefined, scope);
        return { before: row ? quizSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = patchSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const existing = await findOneWithDecryption(em, MarketingQuizConfig, { id: parsed.data.id, ...scope }, undefined, scope);
            if (!existing)
                throw new CrudHttpError(404, { error: 'Not found' });
            const row = await upsertQuizDraft(em, scope, {
                ...parsed.data,
                id: existing.id,
                title: parsed.data.title ?? existing.title,
                slug: parsed.data.slug ?? existing.slug,
            } as never);
            return { id: row.id, status: row.status };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingQuizConfig, { id: result.id, ...scope }, undefined, scope);
        return row ? quizSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as QuizSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.quizzes.update',
            actionFallback: 'Update quiz',
            resourceKind: 'marketing_automation.quiz',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<QuizSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => { await restoreQuiz(em, before); });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<QuizSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo quiz update without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => { await restoreQuiz(em, after); });
        return { id: after.id, status: after.status };
    },
};
registerCommand(createQuiz);
registerCommand(updateQuiz);
