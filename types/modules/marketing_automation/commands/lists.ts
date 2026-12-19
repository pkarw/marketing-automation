import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler, CommandRuntimeContext } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingConsent, MarketingStaticList, MarketingStaticListMember } from "../data/entities.js";
import { recordConsent } from "../lib/consent.js";
import { findSubjectByEmailWithIndex, upsertEmailIndex } from "../lib/email-index.js";
import { emailHash, marketingEmailHash, marketingEmailHashCandidates } from "../lib/email-lookup.js";
import { planCsvImport } from "../lib/lists/import-plan.js";
import type { ImportConsentMode } from "../lib/lists/import-plan.js";
import { buildMarketingLog, commandEm, requireMarketingScope, restoreDates, snapshotRecord, withMarketingCommandWrite, readUndoPayload, type MarketingSnapshot, type MarketingUndoPayload, } from "./shared.js";
type Scope = {
    tenantId: string;
    organizationId: string;
};
type ListSnapshot = MarketingSnapshot & {
    name: string;
    description: string | null;
    source: string;
    memberCount: number;
    origin: string | null;
    deletedAt: string | null;
};
type MemberSnapshot = {
    id: string;
    listId: string;
    contactId: string | null;
    email: string;
    normalizedEmailHash: string;
    consentStatus: string;
    consentSource: string | null;
};
function requireScope(ctx: CommandRuntimeContext, raw?: unknown): Scope {
    return requireMarketingScope(ctx, raw, 'A list requires a tenant and an organization');
}
function listSnapshot(row: MarketingStaticList): ListSnapshot {
    return snapshotRecord(row as unknown as Record<string, unknown> & {
        id: string;
        tenantId: string;
        organizationId: string;
    }, [
        'name', 'description', 'source', 'memberCount', 'origin', 'deletedAt', 'createdAt', 'updatedAt',
    ]) as ListSnapshot;
}
function memberSnapshot(row: MarketingStaticListMember): MemberSnapshot {
    return {
        id: row.id,
        listId: row.listId,
        contactId: row.contactId ?? null,
        email: row.email,
        normalizedEmailHash: row.normalizedEmailHash,
        consentStatus: row.consentStatus,
        consentSource: row.consentSource ?? null,
    };
}
async function loadList(em: EntityManager, id: string, scope: Scope, includeDeleted = false): Promise<MarketingStaticList | null> {
    return findOneWithDecryption(em, MarketingStaticList, includeDeleted ? { id, ...scope } : { id, ...scope, deletedAt: null }, undefined, scope);
}
async function loadMembers(em: EntityManager, listId: string, scope: Scope): Promise<MemberSnapshot[]> {
    const rows = await findWithDecryption(em, MarketingStaticListMember, { ...scope, listId }, undefined, scope);
    return rows.map(memberSnapshot);
}
async function restoreList(em: EntityManager, snapshot: ListSnapshot, scope: Scope): Promise<MarketingStaticList> {
    let row = await loadList(em, snapshot.id, scope, true);
    if (!row) {
        row = em.create(MarketingStaticList, {
            id: snapshot.id,
            ...scope,
            name: snapshot.name,
            description: snapshot.description,
            source: snapshot.source,
            memberCount: snapshot.memberCount,
            origin: (snapshot.origin as 'ai' | 'mcp' | null) ?? null,
        });
        em.persist(row);
    }
    else {
        row.name = snapshot.name;
        row.description = snapshot.description;
        row.source = snapshot.source;
        row.memberCount = snapshot.memberCount;
        row.origin = (snapshot.origin as 'ai' | 'mcp' | null) ?? null;
        row.deletedAt = snapshot.deletedAt ? new Date(snapshot.deletedAt) : null;
    }
    await em.flush();
    return row;
}
async function restoreMembers(em: EntityManager, listId: string, scope: Scope, members: MemberSnapshot[]): Promise<void> {
    const existing = await findWithDecryption(em, MarketingStaticListMember, { ...scope, listId }, undefined, scope);
    const keep = new Set(members.map((member) => member.id));
    for (const row of existing) {
        if (!keep.has(row.id))
            em.remove(row);
    }
    const byId = new Map(existing.map((row) => [row.id, row]));
    for (const member of members) {
        const current = byId.get(member.id);
        if (current) {
            current.email = member.email;
            current.contactId = member.contactId;
            current.normalizedEmailHash = member.normalizedEmailHash;
            current.consentStatus = member.consentStatus as MarketingStaticListMember['consentStatus'];
            current.consentSource = member.consentSource;
        }
        else {
            em.persist(em.create(MarketingStaticListMember, {
                id: member.id,
                ...scope,
                listId,
                contactId: member.contactId,
                email: member.email,
                normalizedEmailHash: member.normalizedEmailHash,
                consentStatus: member.consentStatus as MarketingStaticListMember['consentStatus'],
                consentSource: member.consentSource,
            }));
        }
    }
    await em.flush();
}
const createSchema = z.object({
    name: z.string().trim().min(1).max(160),
    description: z.string().trim().max(500).optional(),
    origin: z.enum(['ai', 'mcp']).optional(),
    tenantId: z.string().uuid().optional(),
    organizationId: z.string().uuid().optional(),
});
const createList: CommandHandler<z.infer<typeof createSchema>, {
    id: string;
}> = {
    id: 'marketing_automation.lists.create',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const input = createSchema.parse(raw);
        return withMarketingCommandWrite(ctx, async (em) => {
            const row = em.create(MarketingStaticList, {
                ...scope,
                name: input.name,
                description: input.description ?? null,
                source: 'manual',
                origin: input.origin ?? null,
            });
            em.persist(row);
            await em.flush();
            return { id: row.id };
        });
    },
    async captureAfter(_input, result, ctx) {
        const scope = requireScope(ctx, _input);
        const em = commandEm(ctx);
        const row = await loadList(em, result.id, scope, true);
        return row ? listSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as ListSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.lists.create',
            actionFallback: 'Create static list',
            resourceKind: 'marketing_automation.static_list',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotAfter: after,
            undo: { after },
        });
    },
    async undo({ logEntry, ctx }) {
        const payload = readUndoPayload<MarketingUndoPayload<ListSnapshot>>(logEntry);
        const after = payload?.after;
        if (!after)
            return;
        const scope = { tenantId: after.tenantId, organizationId: after.organizationId };
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await loadList(em, after.id, scope, true);
            if (!row)
                return;
            row.deletedAt = new Date();
            await em.flush();
        });
    },
    async redo({ logEntry, ctx }) {
        const payload = readUndoPayload<MarketingUndoPayload<ListSnapshot>>(logEntry);
        const after = payload?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo list create without a snapshot' });
        const scope = { tenantId: after.tenantId, organizationId: after.organizationId };
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreList(em, { ...after, deletedAt: null }, scope);
        });
        return { id: after.id };
    },
};
const updateSchema = z.object({
    id: z.string().uuid(),
    name: z.string().trim().min(1).max(160).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    tenantId: z.string().uuid().optional(),
    organizationId: z.string().uuid().optional(),
});
const updateList: CommandHandler<z.infer<typeof updateSchema>, {
    id: string;
}> = {
    id: 'marketing_automation.lists.update',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const input = updateSchema.parse(raw);
        const em = commandEm(ctx);
        const row = await loadList(em, input.id, scope);
        return { before: row ? listSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const input = updateSchema.parse(raw);
        return withMarketingCommandWrite(ctx, async (em) => {
            const row = await loadList(em, input.id, scope);
            if (!row)
                throw new CrudHttpError(404, { error: 'List not found' });
            if (input.name)
                row.name = input.name;
            if (input.description !== undefined)
                row.description = input.description;
            await em.flush();
            return { id: row.id };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireScope(ctx, raw);
        const row = await loadList(commandEm(ctx), result.id, scope, true);
        return row ? listSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const before = snapshots.before as ListSnapshot | undefined;
        const after = snapshots.after as ListSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.lists.update',
            actionFallback: 'Update static list',
            resourceKind: 'marketing_automation.static_list',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: before,
            snapshotAfter: after,
            changes: before ? { name: { from: before.name, to: after.name }, description: { from: before.description, to: after.description } } : null,
            undo: { before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const payload = readUndoPayload<MarketingUndoPayload<ListSnapshot>>(logEntry);
        const before = payload?.before;
        if (!before)
            return;
        const scope = { tenantId: before.tenantId, organizationId: before.organizationId };
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreList(em, restoreDates(before, ['deletedAt', 'createdAt', 'updatedAt']) as ListSnapshot, scope);
        });
    },
    async redo({ logEntry, ctx }) {
        const payload = readUndoPayload<MarketingUndoPayload<ListSnapshot>>(logEntry);
        const after = payload?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo list update without a snapshot' });
        const scope = { tenantId: after.tenantId, organizationId: after.organizationId };
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreList(em, after, scope);
        });
        return { id: after.id };
    },
};
const deleteList: CommandHandler<{
    id: string;
}, {
    id: string;
}> = {
    id: 'marketing_automation.lists.delete',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const id = z.string().uuid().parse((raw as {
            id?: unknown;
        }).id);
        const em = commandEm(ctx);
        const row = await loadList(em, id, scope);
        if (!row)
            return { before: undefined };
        return { before: { ...listSnapshot(row), members: await loadMembers(em, id, scope) } };
    },
    async execute(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const id = z.string().uuid().parse((raw as {
            id?: unknown;
        }).id);
        return withMarketingCommandWrite(ctx, async (em) => {
            const row = await loadList(em, id, scope);
            if (!row)
                throw new CrudHttpError(404, { error: 'List not found' });
            row.deletedAt = new Date();
            await em.flush();
            return { id };
        });
    },
    async buildLog({ snapshots }) {
        const before = snapshots.before as (ListSnapshot & {
            members?: MemberSnapshot[];
        }) | undefined;
        if (!before)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.lists.delete',
            actionFallback: 'Delete static list',
            resourceKind: 'marketing_automation.static_list',
            resourceId: before.id,
            tenantId: before.tenantId,
            organizationId: before.organizationId,
            snapshotBefore: before,
            undo: { before, members: before.members },
        });
    },
    async undo({ logEntry, ctx }) {
        const payload = readUndoPayload<MarketingUndoPayload<ListSnapshot> & {
            members?: MemberSnapshot[];
        }>(logEntry);
        const before = payload?.before;
        if (!before)
            return;
        const scope = { tenantId: before.tenantId, organizationId: before.organizationId };
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreList(em, { ...before, deletedAt: null }, scope);
            if (payload?.members)
                await restoreMembers(em, before.id, scope, payload.members);
        });
    },
    async redo({ logEntry, ctx }) {
        const payload = readUndoPayload<MarketingUndoPayload<ListSnapshot>>(logEntry);
        const before = payload?.before;
        if (!before)
            throw new CrudHttpError(409, { error: 'Cannot redo list delete without a snapshot' });
        const scope = { tenantId: before.tenantId, organizationId: before.organizationId };
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await loadList(em, before.id, scope, true);
            if (!row)
                return;
            row.deletedAt = new Date();
            await em.flush();
        });
        return { id: before.id };
    },
};
const importSchema = z.object({
    listId: z.string().uuid(),
    csv: z.string().min(1).max(5000000),
    consentMode: z.enum(['pending', 'subscribed']),
    consentSource: z.string().trim().max(300).optional(),
    dryRun: z.boolean().default(true),
    mapping: z.record(z.string(), z.string()).optional(),
    tenantId: z.string().uuid().optional(),
    organizationId: z.string().uuid().optional(),
});
const importCsv: CommandHandler<z.infer<typeof importSchema>, {
    totalRows: number;
    imported: number;
    updated: number;
    skipped: number;
    errors: number;
}> = {
    id: 'marketing_automation.lists.import_csv',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const input = importSchema.parse(raw);
        const em = commandEm(ctx);
        const list = await loadList(em, input.listId, scope);
        if (!list)
            return { before: undefined };
        return { before: { ...listSnapshot(list), members: await loadMembers(em, list.id, scope) } };
    },
    async execute(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const input = importSchema.parse(raw);
        if (input.consentMode === 'subscribed' && !input.consentSource?.trim()) {
            throw new CrudHttpError(400, { error: 'A documented consent source is required', code: 'marketing_automation.validation.consentSourceRequired' });
        }
        return withMarketingCommandWrite(ctx, async (em) => {
            const list = await loadList(em, input.listId, scope);
            if (!list)
                throw new CrudHttpError(404, { error: 'List not found' });
            const plan = planCsvImport(input.csv, input.mapping);
            let imported = 0;
            let updated = 0;
            let skipped = 0;
            if (!input.dryRun) {
                for (const row of plan.rows) {
                    if (row.error || !row.email) {
                        skipped += 1;
                        continue;
                    }
                    const outcome = await upsertMember(em, scope, list.id, row.email, marketingEmailHash(row.email), input.consentMode, input.consentSource ?? null);
                    if (outcome === 'imported')
                        imported += 1;
                    else if (outcome === 'updated')
                        updated += 1;
                    else
                        skipped += 1;
                }
                list.memberCount = await em.count(MarketingStaticListMember, { ...scope, listId: list.id });
                list.source = 'csv';
                await em.flush();
            }
            return {
                totalRows: plan.rows.length,
                imported,
                updated,
                skipped: input.dryRun ? plan.rows.filter((row) => row.error).length : skipped,
                errors: plan.errors,
            };
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireScope(ctx, raw);
        const input = importSchema.parse(raw);
        const em = commandEm(ctx);
        const list = await loadList(em, input.listId, scope, true);
        if (!list)
            return null;
        return { ...listSnapshot(list), members: await loadMembers(em, list.id, scope) };
    },
    async buildLog({ snapshots, input }) {
        const before = snapshots.before as (ListSnapshot & {
            members?: MemberSnapshot[];
        }) | undefined;
        const after = snapshots.after as (ListSnapshot & {
            members?: MemberSnapshot[];
        }) | undefined;
        const parsed = importSchema.parse(input);
        if (parsed.dryRun || !after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.lists.import_csv',
            actionFallback: 'Import static list members',
            resourceKind: 'marketing_automation.static_list',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: before,
            snapshotAfter: after,
            undo: { before, after, members: before?.members },
        });
    },
    async undo({ logEntry, ctx }) {
        const payload = readUndoPayload<MarketingUndoPayload<ListSnapshot> & {
            members?: MemberSnapshot[];
            before?: ListSnapshot & {
                members?: MemberSnapshot[];
            };
        }>(logEntry);
        const before = payload?.before;
        if (!before)
            return;
        const scope = { tenantId: before.tenantId, organizationId: before.organizationId };
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreList(em, before, scope);
            await restoreMembers(em, before.id, scope, payload?.members ?? before.members ?? []);
        });
    },
    async redo({ logEntry, ctx, input }) {
        return importCsv.execute(input, ctx);
    },
};
async function upsertMember(em: EntityManager, scope: Scope, listId: string, email: string, hash: string, mode: ImportConsentMode, consentSource: string | null): Promise<'imported' | 'updated' | 'skipped'> {
    const contactId = await findSubjectByEmailWithIndex(em, scope, email).catch(() => null);
    if (contactId) {
        const consent = await findOneWithDecryption(em, MarketingConsent, { ...scope, subjectEntityId: contactId, channel: 'email' }, undefined, scope);
        if (consent?.state === 'unsubscribed') {
            const existing = await findOneWithDecryption(em, MarketingStaticListMember, { ...scope, listId, normalizedEmailHash: { $in: marketingEmailHashCandidates(email) } }, undefined, scope);
            if (!existing) {
                em.persist(em.create(MarketingStaticListMember, {
                    ...scope, listId, contactId, email, normalizedEmailHash: hash,
                    consentStatus: 'unsubscribed', consentSource: 'preserved_unsubscribed',
                }));
            }
            return 'skipped';
        }
    }
    const status = mode === 'subscribed' ? 'subscribed' : 'pending';
    const existing = await findOneWithDecryption(em, MarketingStaticListMember, { ...scope, listId, normalizedEmailHash: { $in: marketingEmailHashCandidates(email) } }, undefined, scope);
    if (existing) {
        if (existing.consentStatus === 'unsubscribed')
            return 'skipped';
        existing.email = email;
        existing.contactId = contactId;
        if (existing.consentStatus !== 'subscribed')
            existing.consentStatus = status;
        existing.consentSource = consentSource;
    }
    else {
        em.persist(em.create(MarketingStaticListMember, {
            ...scope, listId, contactId, email, normalizedEmailHash: hash, consentStatus: status, consentSource,
        }));
    }
    if (mode === 'subscribed' && contactId) {
        await recordConsent(em, {
            scope, subjectEntityId: contactId, channel: 'email', state: 'subscribed',
            source: 'import', reason: consentSource, now: new Date(),
        });
    }
    if (contactId)
        await upsertEmailIndex(em, scope, contactId, email).catch(() => undefined);
    return existing ? 'updated' : 'imported';
}
export { emailHash };
registerCommand(createList);
registerCommand(updateList);
registerCommand(deleteList);
registerCommand(importCsv);
