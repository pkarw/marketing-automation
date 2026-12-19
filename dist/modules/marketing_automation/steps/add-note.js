import { z } from "zod";
import { interpolate } from "../lib/interpolate.js";
const paramsSchema = z.object({
    activityType: z.string().min(1).max(100).default('note'),
    subject: z.string().max(200).optional(),
    body: z.string().min(1).max(8000),
    dealId: z.string().uuid().optional(),
});
/**
 * Notes are customer interactions on Open Mercato 0.12.
 *
 * `customers.interactions.create` is the canonical write. `customers.activities.create` still
 * exists as a deprecated adapter onto that command, and `customers.comments.create` writes a
 * different `customer_comments` row. This step uses the canonical command so the note lands on
 * the same timeline the CRM calendar and activity feed read.
 */
export const addNoteStep = {
    type: 'add_note',
    labelKey: 'marketing_automation.step.add_note.label',
    descriptionKey: 'marketing_automation.step.add_note.description',
    icon: 'file',
    paramsSchema,
    uiFields: [
        { name: 'activityType', kind: 'text', labelKey: 'marketing_automation.step.add_note.param.activityType' },
        { name: 'subject', kind: 'text', labelKey: 'marketing_automation.step.add_note.param.subject' },
        { name: 'body', kind: 'textarea', labelKey: 'marketing_automation.step.add_note.param.body', required: true },
        { name: 'dealId', kind: 'text', labelKey: 'marketing_automation.step.add_note.param.dealId' },
    ],
    async execute(ctx, rawParams, deps) {
        const params = paramsSchema.parse(rawParams);
        const stepId = ctx.actionId ?? 'add_note';
        const bag = ctx.crmEffects;
        if (bag && typeof bag === 'object' && typeof bag[stepId] === 'string') {
            return { status: 'done', detail: 'note already logged' };
        }
        if (!ctx.subjectEntityId)
            return { status: 'skipped', detail: 'no subject for the note' };
        const values = { trigger: ctx };
        const commandBus = deps.container.resolve('commandBus');
        const dealId = params.dealId ?? (typeof ctx.dealId === 'string' ? ctx.dealId : undefined);
        const occurredAt = deps.now.toISOString();
        const { result } = await commandBus.execute('customers.interactions.create', {
            input: {
                tenantId: deps.scope.tenantId,
                organizationId: deps.scope.organizationId,
                entityId: ctx.subjectEntityId,
                interactionType: params.activityType,
                title: params.subject ? interpolate(params.subject, values, 'text') : null,
                body: interpolate(params.body, values, 'text'),
                occurredAt,
                status: 'done',
                ...(dealId ? { dealId } : {}),
            },
            ctx: deps.commandContext,
        });
        const noteId = result?.interactionId ?? result?.activityId ?? 'created';
        return {
            status: 'done',
            detail: `logged activity ${noteId}`,
            contextPatch: { crmEffects: { ...(typeof bag === 'object' && bag ? bag : {}), [stepId]: noteId } },
        };
    },
};
