import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler, CommandRuntimeContext } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { MarketingForm } from "../data/entities.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
function requireScope(ctx: CommandRuntimeContext, raw?: unknown) {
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
        throw new CrudHttpError(400, { error: 'A form requires a tenant and an organization' });
    return { tenantId, organizationId };
}
const createSchema = z.object({
    title: z.string().trim().min(1).max(160),
    slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    description: z.string().max(500).optional(),
    origin: z.enum(['ai', 'mcp']).optional(),
    tenantId: z.string().uuid().optional(),
    organizationId: z.string().uuid().optional(),
});
const createForm: CommandHandler<z.infer<typeof createSchema>, {
    id: string;
}> = {
    id: 'marketing_automation.forms.create',
    async execute(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const input = createSchema.parse(raw);
        const em = ctx.container.resolve<EntityManager>('em').fork();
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
        await em.persist(row).flush();
        return { id: row.id };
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
const updateForm: CommandHandler<z.infer<typeof updateSchema>, {
    id: string;
}> = {
    id: 'marketing_automation.forms.update',
    async execute(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const input = updateSchema.parse(raw);
        const em = ctx.container.resolve<EntityManager>('em').fork();
        const row = await findOneWithDecryption(em, MarketingForm, { id: input.id, ...scope }, undefined, scope);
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
    },
};
const publishForm: CommandHandler<{
    id: string;
}, {
    id: string;
    status: string;
}> = {
    id: 'marketing_automation.forms.publish',
    async execute(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const id = z.string().uuid().parse((raw as {
            id?: unknown;
        }).id);
        const em = ctx.container.resolve<EntityManager>('em').fork();
        const row = await findOneWithDecryption(em, MarketingForm, { id, ...scope }, undefined, scope);
        if (!row)
            throw new CrudHttpError(404, { error: 'Form not found' });
        if (row.doubleOptInEnabled) {
            const subject = row.confirmationEmailSubject ?? '';
            const doc = JSON.stringify(row.confirmationEmailDocument ?? {});
            if (!subject.includes('{{doi.confirmUrl}}') && !doc.includes('{{doi.confirmUrl}}')) {
                throw new CrudHttpError(400, { error: 'The confirmation mail must include {{doi.confirmUrl}}', code: 'marketing_automation.validation.doiLinkMissing' });
            }
        }
        const { assertPublishAllowed } = await import("../lib/approvals.js");
        try {
            await assertPublishAllowed(em, ctx.container, scope, 'form', row.id);
        }
        catch (error) {
            throw new CrudHttpError(409, {
                error: error instanceof Error ? error.message : 'Publishing requires approval',
                code: 'marketing_automation.approvals.publishBlocked',
            });
        }
        row.status = 'published';
        row.reviewedAt = new Date();
        await em.flush();
        return { id: row.id, status: row.status };
    },
};
const unpublishForm: CommandHandler<{
    id: string;
}, {
    id: string;
    status: string;
}> = {
    id: 'marketing_automation.forms.unpublish',
    async execute(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const id = z.string().uuid().parse((raw as {
            id?: unknown;
        }).id);
        const em = ctx.container.resolve<EntityManager>('em').fork();
        const row = await findOneWithDecryption(em, MarketingForm, { id, ...scope }, undefined, scope);
        if (!row)
            throw new CrudHttpError(404, { error: 'Form not found' });
        row.status = 'draft';
        await em.flush();
        return { id: row.id, status: row.status };
    },
};
const archiveForm: CommandHandler<{
    id: string;
}, {
    id: string;
}> = {
    id: 'marketing_automation.forms.archive',
    async execute(raw, ctx) {
        const scope = requireScope(ctx, raw);
        const id = z.string().uuid().parse((raw as {
            id?: unknown;
        }).id);
        const em = ctx.container.resolve<EntityManager>('em').fork();
        const row = await findOneWithDecryption(em, MarketingForm, { id, ...scope }, undefined, scope);
        if (!row)
            throw new CrudHttpError(404, { error: 'Form not found' });
        row.status = 'archived';
        await em.flush();
        return { id };
    },
};
registerCommand(createForm);
registerCommand(updateForm);
registerCommand(publishForm);
registerCommand(unpublishForm);
registerCommand(archiveForm);
