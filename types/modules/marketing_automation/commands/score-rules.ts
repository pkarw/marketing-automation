import type { EntityManager } from "@mikro-orm/postgresql";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { enforceCommandOptimisticLockWithGuards } from "@open-mercato/shared/lib/crud/optimistic-lock-command";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingScoreRule } from "../data/entities.js";
import { scoreRuleCreateSchema, scoreRuleUpdateSchema } from "../data/validators.js";
import { isForbiddenRuleExpression } from "../lib/score-rules.js";
import { enqueueScoreRulesRecompute } from "../lib/queue.js";
import { buildMarketingLog, commandEm, deferMarketingSideEffect, readUndoPayload, requireMarketingScope, snapshotRecord, withMarketingCommandWrite, type MarketingSnapshot, type MarketingUndoPayload, } from "./shared.js";
type RuleSnapshot = MarketingSnapshot & {
    name: string;
    description: string | null;
    expression: Record<string, unknown> | null;
    points: number;
    isEnabled: boolean;
    deletedAt: string | null;
};
function ruleSnapshot(row: MarketingScoreRule): RuleSnapshot {
    return {
        ...snapshotRecord(row as unknown as Record<string, unknown> & {
            id: string;
            tenantId: string;
            organizationId: string;
        }, [
            'name', 'description', 'expression', 'points', 'isEnabled', 'deletedAt', 'createdAt', 'updatedAt',
        ]),
        name: row.name,
        description: row.description ?? null,
        expression: (row.expression ?? null) as Record<string, unknown> | null,
        points: row.points,
        isEnabled: row.isEnabled,
        deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    };
}
function present(rule: MarketingScoreRule) {
    return {
        id: rule.id,
        name: rule.name,
        description: rule.description ?? null,
        expression: rule.expression ?? null,
        points: rule.points,
        isEnabled: rule.isEnabled,
        updatedAt: rule.updatedAt.toISOString(),
    };
}
async function restoreRule(em: EntityManager, snapshot: RuleSnapshot) {
    const scope = { tenantId: snapshot.tenantId, organizationId: snapshot.organizationId };
    let row = await findOneWithDecryption(em, MarketingScoreRule, { id: snapshot.id, ...scope }, undefined, scope);
    if (!row) {
        row = em.create(MarketingScoreRule, { id: snapshot.id, ...scope, name: snapshot.name, points: snapshot.points });
        em.persist(row);
    }
    row.name = snapshot.name;
    row.description = snapshot.description;
    row.expression = snapshot.expression;
    row.points = snapshot.points;
    row.isEnabled = snapshot.isEnabled;
    row.deletedAt = snapshot.deletedAt ? new Date(snapshot.deletedAt) : null;
    await em.flush();
    return row;
}
async function queueAfter(em: EntityManager, scope: {
    tenantId: string;
    organizationId: string;
}) {
    await deferMarketingSideEffect(em, () => enqueueScoreRulesRecompute(scope));
}
const createRule: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.score_rules.create',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = scoreRuleCreateSchema.safeParse(raw);
        if (!parsed.success) {
            const issue = parsed.error.issues[0];
            throw new CrudHttpError(400, { error: issue ? `${issue.path.join('.') || 'payload'}: ${issue.message}` : 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' });
        }
        if (isForbiddenRuleExpression(parsed.data.expression)) {
            throw new CrudHttpError(400, { error: 'A score rule cannot read the score or segment membership', code: 'marketing_automation.errors.scoreRuleSelfReference' });
        }
        return withMarketingCommandWrite(ctx, async (em) => {
            const rule = em.create(MarketingScoreRule, {
                ...scope,
                name: parsed.data.name,
                description: parsed.data.description ?? null,
                expression: (parsed.data.expression ?? null) as Record<string, unknown> | null,
                points: parsed.data.points,
                isEnabled: parsed.data.isEnabled ?? true,
            });
            em.persist(rule);
            await em.flush();
            await queueAfter(em, scope);
            return present(rule);
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingScoreRule, { id: String(result.id), ...scope }, undefined, scope);
        return row ? ruleSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as RuleSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.score_rules.create',
            actionFallback: 'Create score rule',
            resourceKind: 'marketing_automation.score_rule',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotAfter: after,
            undo: { after },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<RuleSnapshot>>(logEntry)?.after;
        if (!after)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingScoreRule, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row)
                return;
            row.deletedAt = new Date();
            await em.flush();
            await queueAfter(em, { tenantId: after.tenantId, organizationId: after.organizationId });
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<RuleSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo score rule create without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreRule(em, { ...after, deletedAt: null });
            await queueAfter(em, { tenantId: after.tenantId, organizationId: after.organizationId });
        });
        return { id: after.id };
    },
};
const updateRule: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.score_rules.update',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingScoreRule, { id, ...scope, deletedAt: null }, undefined, scope);
        return { before: row ? ruleSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = scoreRuleUpdateSchema.safeParse(raw);
        if (!parsed.success) {
            const issue = parsed.error.issues[0];
            throw new CrudHttpError(400, { error: issue ? `${issue.path.join('.') || 'payload'}: ${issue.message}` : 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' });
        }
        if (parsed.data.expression !== undefined && isForbiddenRuleExpression(parsed.data.expression)) {
            throw new CrudHttpError(400, { error: 'A score rule cannot read the score or segment membership', code: 'marketing_automation.errors.scoreRuleSelfReference' });
        }
        const id = typeof raw.id === 'string' ? raw.id : '';
        return withMarketingCommandWrite(ctx, async (em) => {
            const rule = await findOneWithDecryption(em, MarketingScoreRule, { id, ...scope, deletedAt: null }, undefined, scope);
            if (!rule)
                throw new CrudHttpError(404, { error: 'Not found' });
            await enforceCommandOptimisticLockWithGuards(ctx.container, {
                resourceKind: 'marketing_automation.score_rule',
                resourceId: rule.id,
                current: rule.updatedAt,
                expected: parsed.data.updatedAt,
                request: ctx.request ?? null,
            });
            if (parsed.data.name !== undefined)
                rule.name = parsed.data.name;
            if (parsed.data.description !== undefined)
                rule.description = parsed.data.description;
            if (parsed.data.expression !== undefined)
                rule.expression = (parsed.data.expression ?? null) as Record<string, unknown> | null;
            if (parsed.data.points !== undefined)
                rule.points = parsed.data.points;
            if (parsed.data.isEnabled !== undefined)
                rule.isEnabled = parsed.data.isEnabled;
            await em.flush();
            await queueAfter(em, scope);
            return present(rule);
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingScoreRule, { id: String(result.id), ...scope }, undefined, scope);
        return row ? ruleSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as RuleSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.score_rules.update',
            actionFallback: 'Update score rule',
            resourceKind: 'marketing_automation.score_rule',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<RuleSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreRule(em, before);
            await queueAfter(em, { tenantId: before.tenantId, organizationId: before.organizationId });
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<RuleSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo score rule update without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreRule(em, after);
            await queueAfter(em, { tenantId: after.tenantId, organizationId: after.organizationId });
        });
        return { id: after.id };
    },
};
const deleteRule: CommandHandler<{
    id: string;
}, {
    ok: true;
}> = {
    id: 'marketing_automation.score_rules.delete',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingScoreRule, { id: raw.id, ...scope, deletedAt: null }, undefined, scope);
        return { before: row ? ruleSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return withMarketingCommandWrite(ctx, async (em) => {
            const rule = await findOneWithDecryption(em, MarketingScoreRule, { id: raw.id, ...scope, deletedAt: null }, undefined, scope);
            if (!rule)
                throw new CrudHttpError(404, { error: 'Not found' });
            await enforceCommandOptimisticLockWithGuards(ctx.container, {
                resourceKind: 'marketing_automation.score_rule',
                resourceId: rule.id,
                current: rule.updatedAt,
                expected: undefined,
                request: ctx.request ?? null,
            });
            rule.deletedAt = new Date();
            await em.flush();
            await queueAfter(em, scope);
            return { ok: true as const };
        });
    },
    async buildLog({ snapshots }) {
        const before = snapshots.before as RuleSnapshot | undefined;
        if (!before)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.score_rules.delete',
            actionFallback: 'Delete score rule',
            resourceKind: 'marketing_automation.score_rule',
            resourceId: before.id,
            tenantId: before.tenantId,
            organizationId: before.organizationId,
            snapshotBefore: before,
            undo: { before },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<RuleSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreRule(em, { ...before, deletedAt: null });
            await queueAfter(em, { tenantId: before.tenantId, organizationId: before.organizationId });
        });
    },
    async redo({ input, ctx }) {
        return deleteRule.execute(input, ctx);
    },
};
registerCommand(createRule);
registerCommand(updateRule);
registerCommand(deleteRule);
