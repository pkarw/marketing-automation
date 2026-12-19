import { z } from "zod";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import { interpolate } from "../lib/interpolate.js";
import type { StepHandler } from "../lib/engine/registry.js";
import type { AutomationContext } from "../lib/engine/types.js";
import type { StepDeps } from "./deps.js";
const paramsSchema = z.object({
    title: z.string().min(1).max(200),
    description: z.string().max(4000).optional(),
    dueOffsetDays: z.number().int().min(0).max(365).default(1),
    priority: z.enum(['low', 'normal', 'high']).default('normal'),
    ownerUserId: z.string().uuid().optional(),
});
/**
 * `customers.todos.create` does not accept an assignee.
 *
 * On Open Mercato 0.12 the todos command is a deprecated adapter onto interactions. It maps
 * `createdByUserId` onto `authorUserId` and drops everything else. The canonical task is
 * `customers.interactions.create` with `interactionType: 'task'` and `ownerUserId`, which is
 * the field the CRM calendar and todo list actually read.
 */
export const createTaskStep: StepHandler<StepDeps> = {
    type: 'create_task',
    labelKey: 'marketing_automation.step.create_task.label',
    descriptionKey: 'marketing_automation.step.create_task.description',
    icon: 'check',
    paramsSchema,
    uiFields: [
        { name: 'title', kind: 'text', labelKey: 'marketing_automation.step.create_task.param.title', required: true },
        { name: 'description', kind: 'textarea', labelKey: 'marketing_automation.step.create_task.param.description' },
        { name: 'dueOffsetDays', kind: 'number', labelKey: 'marketing_automation.step.create_task.param.dueOffsetDays' },
        { name: 'ownerUserId', kind: 'text', labelKey: 'marketing_automation.step.create_task.param.ownerUserId' },
    ],
    async execute(ctx: AutomationContext, rawParams, deps: StepDeps) {
        const params = paramsSchema.parse(rawParams);
        const stepId = ctx.actionId ?? 'create_task';
        const bag = ctx.crmEffects;
        if (bag && typeof bag === 'object' && typeof (bag as Record<string, unknown>)[stepId] === 'string') {
            return { status: 'done', detail: 'task already created' };
        }
        if (!ctx.subjectEntityId)
            return { status: 'skipped', detail: 'no subject for the task' };
        const due = new Date(deps.now.getTime() + params.dueOffsetDays * 86400000);
        const title = interpolate(params.title, { trigger: ctx }, 'text').slice(0, 200);
        const commandBus = deps.container.resolve<CommandBus>('commandBus');
        const { result } = await commandBus.execute<Record<string, unknown>, {
            interactionId?: string;
            todoId?: string;
        }>('customers.interactions.create', {
            input: {
                tenantId: deps.scope.tenantId,
                organizationId: deps.scope.organizationId,
                entityId: ctx.subjectEntityId,
                interactionType: 'task',
                title,
                body: params.description ? interpolate(params.description, { trigger: ctx }, 'text') : null,
                status: 'planned',
                scheduledAt: due.toISOString(),
                ownerUserId: params.ownerUserId ?? null,
                priority: params.priority === 'high' ? 1 : params.priority === 'low' ? 3 : 2,
            },
            ctx: deps.commandContext,
        });
        const taskId = result?.interactionId ?? result?.todoId ?? 'created';
        return {
            status: 'done',
            detail: `created task ${taskId}`,
            contextPatch: { crmEffects: { ...(typeof bag === 'object' && bag ? bag as object : {}), [stepId]: taskId } },
        };
    },
};
