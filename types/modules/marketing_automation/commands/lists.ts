import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler, CommandRuntimeContext } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingConsent, MarketingStaticList, MarketingStaticListMember } from "../data/entities.js";
import { recordConsent } from "../lib/consent.js";
import { findSubjectByEmailWithIndex, upsertEmailIndex } from "../lib/email-index.js";
import { emailHash, marketingEmailHash, marketingEmailHashCandidates } from "../lib/email-lookup.js";
import { planCsvImport } from "../lib/lists/import-plan.js";
import type { ImportConsentMode } from "../lib/lists/import-plan.js";
type Scope = {
    tenantId: string;
    organizationId: string;
};
function requireScope(ctx: CommandRuntimeContext, raw?: unknown): Scope {
    let tenantId = ctx.auth?.tenantId ?? null;
    let organizationId = ctx.auth?.orgId ?? null;
    if ((!tenantId || !organizationId) && ctx.systemActor === true && raw && typeof raw === 'object') {
        const carried = raw as {
            tenantId?: unknown;
            organizationId?: unknown;
        };
        if (!tenantId && typeof carried.tenantId === 'string')
            tenantId = carried.tenantId;
        if (!organizationId && typeof carried.organizationId === 'string')
            organizationId = carried.organizationId;
    }
    if (!tenantId || !organizationId)
        throw new CrudHttpError(400, { error: 'A list requires a tenant and an organization' });
    return { tenantId, organizationId };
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
    async execute(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const input = createSchema.parse(raw);
        const em = ctx.container.resolve<EntityManager>('em').fork();
        const row = em.create(MarketingStaticList, {
            ...scope,
            name: input.name,
            description: input.description ?? null,
            source: 'manual',
            origin: input.origin ?? null,
        });
        await em.persist(row).flush();
        return { id: row.id };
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
    async execute(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const input = updateSchema.parse(raw);
        const em = ctx.container.resolve<EntityManager>('em').fork();
        const row = await findOneWithDecryption(em, MarketingStaticList, { id: input.id, ...scope, deletedAt: null }, undefined, scope);
        if (!row)
            throw new CrudHttpError(404, { error: 'List not found' });
        if (input.name)
            row.name = input.name;
        if (input.description !== undefined)
            row.description = input.description;
        await em.flush();
        return { id: row.id };
    },
};
const deleteList: CommandHandler<{
    id: string;
}, {
    id: string;
}> = {
    id: 'marketing_automation.lists.delete',
    async execute(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const id = z.string().uuid().parse((raw as {
            id?: unknown;
        }).id);
        const em = ctx.container.resolve<EntityManager>('em').fork();
        const row = await findOneWithDecryption(em, MarketingStaticList, { id, ...scope, deletedAt: null }, undefined, scope);
        if (!row)
            throw new CrudHttpError(404, { error: 'List not found' });
        row.deletedAt = new Date();
        await em.flush();
        return { id };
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
    async execute(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const input = importSchema.parse(raw);
        if (input.consentMode === 'subscribed' && !input.consentSource?.trim()) {
            throw new CrudHttpError(400, { error: 'A documented consent source is required', code: 'marketing_automation.validation.consentSourceRequired' });
        }
        const em = ctx.container.resolve<EntityManager>('em').fork();
        const list = await findOneWithDecryption(em, MarketingStaticList, { id: input.listId, ...scope, deletedAt: null }, undefined, scope);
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
