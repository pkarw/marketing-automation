import { z } from "zod";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { MarketingForm } from "../data/entities.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { buildMarketingLog, commandEm, readUndoPayload, requireMarketingScope, snapshotRecord, withMarketingCommandWrite, } from "./shared.js";
function requireScope(ctx, raw) {
    return requireMarketingScope(ctx, raw, 'A form requires a tenant and an organization');
}
function formSnapshot(row) {
    return {
        ...snapshotRecord(row, [
            'slug', 'title', 'description', 'fields', 'consentText', 'doubleOptInEnabled',
            'confirmationEmailSubject', 'confirmationEmailDocument', 'thankYouMessage', 'redirectUrl',
            'staticListId', 'status', 'origin', 'reviewedAt', 'createdAt', 'updatedAt',
        ]),
        slug: row.slug,
        title: row.title,
        description: row.description ?? null,
        fields: row.fields,
        consentText: row.consentText ?? null,
        doubleOptInEnabled: row.doubleOptInEnabled,
        confirmationEmailSubject: row.confirmationEmailSubject ?? null,
        confirmationEmailDocument: row.confirmationEmailDocument ?? null,
        thankYouMessage: row.thankYouMessage ?? null,
        redirectUrl: row.redirectUrl ?? null,
        staticListId: row.staticListId ?? null,
        status: row.status,
        origin: row.origin ?? null,
        reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    };
}
async function loadForm(em, id, scope) {
    return findOneWithDecryption(em, MarketingForm, { id, ...scope }, undefined, scope);
}
async function restoreForm(em, snapshot, scope) {
    let row = await loadForm(em, snapshot.id, scope);
    if (!row) {
        row = em.create(MarketingForm, {
            id: snapshot.id,
            ...scope,
            slug: snapshot.slug,
            title: snapshot.title,
            description: snapshot.description,
            fields: snapshot.fields,
            status: snapshot.status,
        });
        em.persist(row);
    }
    row.slug = snapshot.slug;
    row.title = snapshot.title;
    row.description = snapshot.description;
    row.fields = snapshot.fields;
    row.consentText = snapshot.consentText;
    row.doubleOptInEnabled = snapshot.doubleOptInEnabled;
    row.confirmationEmailSubject = snapshot.confirmationEmailSubject;
    row.confirmationEmailDocument = snapshot.confirmationEmailDocument;
    row.thankYouMessage = snapshot.thankYouMessage;
    row.redirectUrl = snapshot.redirectUrl;
    row.staticListId = snapshot.staticListId;
    row.status = snapshot.status;
    row.origin = snapshot.origin ?? null;
    row.reviewedAt = snapshot.reviewedAt ? new Date(snapshot.reviewedAt) : null;
    await em.flush();
    return row;
}
function formLog(actionKey, fallback, before, after) {
    const snap = after ?? before;
    if (!snap)
        return null;
    return buildMarketingLog({
        actionKey,
        actionFallback: fallback,
        resourceKind: 'marketing_automation.form',
        resourceId: snap.id,
        tenantId: snap.tenantId,
        organizationId: snap.organizationId,
        snapshotBefore: before,
        snapshotAfter: after,
        undo: { before, after },
    });
}
const createSchema = z.object({
    title: z.string().trim().min(1).max(160),
    slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    description: z.string().max(500).optional(),
    origin: z.enum(['ai', 'mcp']).optional(),
    tenantId: z.string().uuid().optional(),
    organizationId: z.string().uuid().optional(),
});
const createForm = {
    id: 'marketing_automation.forms.create',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const input = createSchema.parse(raw);
        return withMarketingCommandWrite(ctx, async (em) => {
            const row = em.create(MarketingForm, {
                ...scope,
                title: input.title,
                slug: input.slug,
                description: input.description ?? null,
                fields: [
                    { key: 'email', type: 'email', required: true, label: 'Email' },
                    { key: 'firstName', type: 'text', required: false, label: 'First name' },
                    { key: 'consent', type: 'consent', required: true, label: 'Email consent' },
                ],
                status: 'draft',
                doubleOptInEnabled: true,
                confirmationEmailSubject: 'Confirm your subscription',
                confirmationEmailDocument: {
                    html: '<p>Please confirm your subscription.</p><p><a href="{{doi.confirmUrl}}">{{doi.confirmUrl}}</a></p>',
                    mode: 'hosted',
                },
                origin: input.origin ?? null,
            });
            em.persist(row);
            await em.flush();
            return { id: row.id };
        });
    },
    async captureAfter(raw, result, ctx) {
        const row = await loadForm(commandEm(ctx), result.id, requireScope(ctx, raw));
        return row ? formSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        return formLog('marketing_automation.audit.forms.create', 'Create form', undefined, snapshots.after);
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload(logEntry)?.after;
        if (!after)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await loadForm(em, after.id, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row)
                return;
            row.status = 'archived';
            await em.flush();
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo form create without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreForm(em, after, { tenantId: after.tenantId, organizationId: after.organizationId });
        });
        return { id: after.id };
    },
};
const updateSchema = z.object({
    id: z.string().uuid(),
    title: z.string().trim().min(1).max(160).optional(),
    description: z.string().max(2000).nullable().optional(),
    fields: z.array(z.record(z.string(), z.unknown())).optional(),
    consentText: z.string().max(2000).nullable().optional(),
    doubleOptInEnabled: z.boolean().optional(),
    confirmationEmailSubject: z.string().max(200).nullable().optional(),
    confirmationEmailDocument: z.record(z.string(), z.unknown()).nullable().optional(),
    thankYouMessage: z.string().max(2000).nullable().optional(),
    slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
    redirectUrl: z.string().max(500).nullable().optional(),
    staticListId: z.string().uuid().nullable().optional(),
    tenantId: z.string().uuid().optional(),
    organizationId: z.string().uuid().optional(),
});
const updateForm = {
    id: 'marketing_automation.forms.update',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const input = updateSchema.parse(raw);
        const row = await loadForm(commandEm(ctx), input.id, scope);
        return { before: row ? formSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const input = updateSchema.parse(raw);
        return withMarketingCommandWrite(ctx, async (em) => {
            const row = await loadForm(em, input.id, scope);
            if (!row || row.status === 'archived')
                throw new CrudHttpError(404, { error: 'Form not found' });
            if (input.title)
                row.title = input.title;
            if (input.description !== undefined)
                row.description = input.description;
            if (input.fields)
                row.fields = input.fields;
            if (input.consentText !== undefined)
                row.consentText = input.consentText;
            if (input.doubleOptInEnabled !== undefined)
                row.doubleOptInEnabled = input.doubleOptInEnabled;
            if (input.confirmationEmailSubject !== undefined)
                row.confirmationEmailSubject = input.confirmationEmailSubject;
            if (input.confirmationEmailDocument !== undefined)
                row.confirmationEmailDocument = input.confirmationEmailDocument;
            if (input.slug)
                row.slug = input.slug;
            if (input.thankYouMessage !== undefined)
                row.thankYouMessage = input.thankYouMessage;
            if (input.redirectUrl !== undefined)
                row.redirectUrl = input.redirectUrl;
            if (input.staticListId !== undefined)
                row.staticListId = input.staticListId;
            await em.flush();
            const { invalidateApprovalOnEdit } = await import("../lib/approvals.js");
            await invalidateApprovalOnEdit(em, scope, 'form', row.id);
            return { id: row.id };
        });
    },
    async captureAfter(raw, result, ctx) {
        const row = await loadForm(commandEm(ctx), result.id, requireScope(ctx, raw));
        return row ? formSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        return formLog('marketing_automation.audit.forms.update', 'Update form', snapshots.before, snapshots.after);
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreForm(em, before, { tenantId: before.tenantId, organizationId: before.organizationId });
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo form update without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreForm(em, after, { tenantId: after.tenantId, organizationId: after.organizationId });
        });
        return { id: after.id };
    },
};
async function changeFormStatus(raw, ctx, next, extra) {
    const scope = requireScope(ctx, raw);
    const id = z.string().uuid().parse(raw.id);
    return withMarketingCommandWrite(ctx, async (em) => {
        const row = await loadForm(em, id, scope);
        if (!row)
            throw new CrudHttpError(404, { error: 'Form not found' });
        if (extra)
            await extra(row, em, scope);
        row.status = next;
        await em.flush();
        return row;
    });
}
const publishForm = {
    id: 'marketing_automation.forms.publish',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const id = z.string().uuid().parse(raw.id);
        const row = await loadForm(commandEm(ctx), id, scope);
        return { before: row ? formSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const row = await changeFormStatus(raw, ctx, 'published', async (form, em, scope) => {
            if (form.doubleOptInEnabled) {
                const subject = form.confirmationEmailSubject ?? '';
                const doc = JSON.stringify(form.confirmationEmailDocument ?? {});
                if (!subject.includes('{{doi.confirmUrl}}') && !doc.includes('{{doi.confirmUrl}}')) {
                    throw new CrudHttpError(400, { error: 'The confirmation mail must include {{doi.confirmUrl}}', code: 'marketing_automation.validation.doiLinkMissing' });
                }
            }
            const { assertPublishAllowed } = await import("../lib/approvals.js");
            try {
                await assertPublishAllowed(em, ctx.container, scope, 'form', form.id);
            }
            catch (error) {
                throw new CrudHttpError(409, {
                    error: error instanceof Error ? error.message : 'Publishing requires approval',
                    code: 'marketing_automation.approvals.publishBlocked',
                });
            }
            form.reviewedAt = new Date();
        });
        return { id: row.id, status: row.status };
    },
    async captureAfter(raw, result, ctx) {
        const row = await loadForm(commandEm(ctx), result.id, requireScope(ctx, raw));
        return row ? formSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        return formLog('marketing_automation.audit.forms.publish', 'Publish form', snapshots.before, snapshots.after);
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreForm(em, before, { tenantId: before.tenantId, organizationId: before.organizationId });
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo form publish without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreForm(em, after, { tenantId: after.tenantId, organizationId: after.organizationId });
        });
        return { id: after.id, status: after.status };
    },
};
const unpublishForm = {
    id: 'marketing_automation.forms.unpublish',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const id = z.string().uuid().parse(raw.id);
        const row = await loadForm(commandEm(ctx), id, scope);
        return { before: row ? formSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const row = await changeFormStatus(raw, ctx, 'draft');
        return { id: row.id, status: row.status };
    },
    async captureAfter(raw, result, ctx) {
        const row = await loadForm(commandEm(ctx), result.id, requireScope(ctx, raw));
        return row ? formSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        return formLog('marketing_automation.audit.forms.unpublish', 'Unpublish form', snapshots.before, snapshots.after);
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreForm(em, before, { tenantId: before.tenantId, organizationId: before.organizationId });
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo form unpublish without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreForm(em, after, { tenantId: after.tenantId, organizationId: after.organizationId });
        });
        return { id: after.id, status: after.status };
    },
};
const archiveForm = {
    id: 'marketing_automation.forms.archive',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const id = z.string().uuid().parse(raw.id);
        const row = await loadForm(commandEm(ctx), id, scope);
        return { before: row ? formSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const row = await changeFormStatus(raw, ctx, 'archived');
        return { id: row.id };
    },
    async captureAfter(raw, result, ctx) {
        const row = await loadForm(commandEm(ctx), result.id, requireScope(ctx, raw));
        return row ? formSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        return formLog('marketing_automation.audit.forms.archive', 'Archive form', snapshots.before, snapshots.after);
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreForm(em, before, { tenantId: before.tenantId, organizationId: before.organizationId });
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo form archive without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => {
            await restoreForm(em, after, { tenantId: after.tenantId, organizationId: after.organizationId });
        });
        return { id: after.id };
    },
};
registerCommand(createForm);
registerCommand(updateForm);
registerCommand(publishForm);
registerCommand(unpublishForm);
registerCommand(archiveForm);
