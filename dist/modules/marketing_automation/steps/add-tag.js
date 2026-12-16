import { z } from "zod";
const paramsSchema = z.object({ tagId: z.string().uuid() });
function isAlreadyAssigned(error) {
    // `customers.tags.assign` answers 409 when the tag is already on the customer. For an
    // automation that is the desired end state, not a failure — and treating it as success is
    // what makes the step idempotent under at-least-once delivery.
    const status = error?.status
        ?? error?.statusCode;
    if (status === 409)
        return true;
    const message = error instanceof Error ? error.message : String(error ?? '');
    return message.includes('Tag already assigned');
}
export const addTagStep = {
    type: 'add_tag',
    labelKey: 'marketing_automation.step.add_tag.label',
    descriptionKey: 'marketing_automation.step.add_tag.description',
    icon: 'tag',
    paramsSchema,
    uiFields: [
        { name: 'tagId', kind: 'customer_tag', labelKey: 'marketing_automation.step.add_tag.param.tagId', required: true },
    ],
    async execute(ctx, rawParams, deps) {
        const { tagId } = paramsSchema.parse(rawParams);
        if (!ctx.subjectEntityId) {
            return { status: 'skipped', detail: 'no subject to tag' };
        }
        const commandBus = deps.container.resolve('commandBus');
        try {
            await commandBus.execute('customers.tags.assign', {
                input: {
                    tenantId: deps.scope.tenantId,
                    organizationId: deps.scope.organizationId,
                    tagId,
                    entityId: ctx.subjectEntityId,
                },
                ctx: deps.commandContext,
            });
            return { status: 'done', detail: `tagged ${tagId}` };
        }
        catch (error) {
            if (isAlreadyAssigned(error)) {
                return { status: 'done', detail: 'tag already present' };
            }
            throw error;
        }
    },
};
