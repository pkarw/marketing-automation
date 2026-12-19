import { z } from "zod";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { CustomerEntity } from "@open-mercato/core/modules/customers/data/entities";
import { interpolate } from "../lib/interpolate.js";
import { subjectHasOpenDeal } from "../lib/crm/deal-read.js";
import { CUSTOMER_PERSON_COMPANY_LINKS } from "../lib/external/tables.js";
import { decideAssignment } from "../lib/lead-routing.js";
import type { StepHandler } from "../lib/engine/registry.js";
import type { AutomationContext } from "../lib/engine/types.js";
import type { StepDeps } from "./deps.js";
const paramsSchema = z.object({
    title: z.string().min(1).max(200),
    description: z.string().max(4000).optional(),
    pipelineId: z.string().uuid().optional(),
    pipelineStageId: z.string().uuid().optional(),
    pipelineStage: z.string().max(100).optional(),
    valueAmount: z.number().min(0).optional(),
    valueCurrency: z.string().length(3).optional(),
    ownerMode: z.enum(['person', 'user', 'routing']).default('person'),
    ownerUserId: z.string().uuid().optional(),
    linkCompany: z.boolean().default(true),
    skipIfOpenDeal: z.boolean().default(true),
    source: z.string().max(150).optional(),
});
function remembered(ctx: AutomationContext, stepId: string): string | null {
    const bag = ctx.crmEffects;
    if (!bag || typeof bag !== 'object')
        return null;
    const value = (bag as Record<string, unknown>)[stepId];
    return typeof value === 'string' ? value : null;
}
export const createDealStep: StepHandler<StepDeps> = {
    type: 'create_deal',
    labelKey: 'marketing_automation.step.create_deal.label',
    descriptionKey: 'marketing_automation.step.create_deal.description',
    icon: 'briefcase',
    paramsSchema,
    uiFields: [
        { name: 'title', kind: 'text', labelKey: 'marketing_automation.step.create_deal.param.title', required: true },
        { name: 'description', kind: 'textarea', labelKey: 'marketing_automation.step.create_deal.param.description' },
        { name: 'pipelineId', kind: 'text', labelKey: 'marketing_automation.step.create_deal.param.pipelineId' },
        { name: 'pipelineStageId', kind: 'text', labelKey: 'marketing_automation.step.create_deal.param.pipelineStageId' },
        { name: 'valueAmount', kind: 'number', labelKey: 'marketing_automation.step.create_deal.param.valueAmount' },
        { name: 'valueCurrency', kind: 'text', labelKey: 'marketing_automation.step.create_deal.param.valueCurrency' },
        { name: 'ownerUserId', kind: 'text', labelKey: 'marketing_automation.step.create_deal.param.ownerUserId' },
        { name: 'linkCompany', kind: 'boolean', labelKey: 'marketing_automation.step.create_deal.param.linkCompany' },
        { name: 'skipIfOpenDeal', kind: 'boolean', labelKey: 'marketing_automation.step.create_deal.param.skipIfOpenDeal' },
    ],
    async execute(ctx, rawParams, deps) {
        const params = paramsSchema.parse(rawParams);
        const stepId = ctx.actionId ?? 'create_deal';
        const existing = remembered(ctx, stepId);
        if (existing)
            return { status: 'done', detail: `deal already created ${existing}` };
        if (!ctx.subjectEntityId)
            return { status: 'skipped', detail: 'no subject for the deal' };
        if (params.skipIfOpenDeal && await subjectHasOpenDeal(deps.em, ctx.subjectEntityId, deps.scope)) {
            return { status: 'skipped', detail: 'open deal already exists' };
        }
        const entity = await findOneWithDecryption(deps.em, CustomerEntity, {
            id: ctx.subjectEntityId,
            tenantId: deps.scope.tenantId,
            organizationId: deps.scope.organizationId,
            deletedAt: null,
        }, undefined, deps.scope);
        let ownerUserId = params.ownerUserId ?? null;
        if (params.ownerMode === 'person') {
            ownerUserId = (entity as {
                ownerUserId?: string | null;
            } | null)?.ownerUserId ?? ownerUserId;
        }
        else if (params.ownerMode === 'routing') {
            const decision = await decideAssignment(deps.em, deps.container, deps.scope, {
                subjectEntityId: ctx.subjectEntityId,
                reassign: false,
            });
            if (decision.assign)
                ownerUserId = decision.userId;
        }
        const values = { customer: { displayName: entity?.displayName ?? '', email: entity?.primaryEmail ?? '' }, trigger: ctx };
        const title = interpolate(params.title, values, 'text').slice(0, 200);
        let companyIds: string[] | undefined;
        if (params.linkCompany) {
            const links = await deps.em.execute<Array<{
                company_entity_id: string;
            }>>(`select company_entity_id from ${CUSTOMER_PERSON_COMPANY_LINKS}
          where person_entity_id = ? and tenant_id = ? and organization_id = ? and deleted_at is null
          limit 5`, [ctx.subjectEntityId, deps.scope.tenantId, deps.scope.organizationId]).catch(() => []);
            companyIds = links.map((row) => row.company_entity_id).filter(Boolean);
        }
        const commandBus = deps.container.resolve<CommandBus>('commandBus');
        const { result } = await commandBus.execute<Record<string, unknown>, {
            dealId: string;
        }>('customers.deals.create', {
            input: {
                tenantId: deps.scope.tenantId,
                organizationId: deps.scope.organizationId,
                title,
                description: params.description ? interpolate(params.description, values, 'text') : null,
                status: 'open',
                pipelineId: params.pipelineId ?? null,
                pipelineStageId: params.pipelineStageId ?? null,
                pipelineStage: params.pipelineStage ?? null,
                valueAmount: params.valueAmount,
                valueCurrency: params.valueCurrency ?? null,
                ownerUserId,
                personIds: [ctx.subjectEntityId],
                primaryPersonEntityId: ctx.subjectEntityId,
                ...(companyIds && companyIds.length > 0 ? { companyIds } : {}),
                source: params.source ?? `marketing_automation:${ctx.campaignId ?? 'journey'}`,
            },
            ctx: deps.commandContext,
        });
        const dealId = result?.dealId;
        if (!dealId)
            return { status: 'skipped', detail: 'deal command returned no id' };
        return {
            status: 'done',
            detail: `created deal ${dealId}`,
            contextPatch: { crmEffects: { ...(typeof ctx.crmEffects === 'object' && ctx.crmEffects ? ctx.crmEffects as object : {}), [stepId]: dealId } },
        };
    },
};
