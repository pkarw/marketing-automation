import { z } from "zod";
import { MarketingContactPreference, MarketingPortalMessage } from "../data/entities.js";
import { readCapabilities } from "../lib/capabilities.js";
import { interpolate } from "../lib/interpolate.js";
import { PRIORITY_RANK, SEND_PORTAL_MESSAGE_DEFAULTS } from "../lib/engine/portal-message.js";
import { CUSTOMER_USERS } from "../lib/external/tables.js";
import type { StepHandler } from "../lib/engine/registry.js";
import type { AutomationContext } from "../lib/engine/types.js";
import type { StepDeps } from "./deps.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export const sendPortalMessageParamsSchema = z.object({
    placement: z.enum(['home', 'dashboard', 'both']).optional(),
    variant: z.enum(['banner', 'card', 'info']).optional(),
    priority: z.enum(['low', 'normal', 'high']).optional(),
    title: z.string().trim().min(1).max(200),
    body: z.string().trim().min(1).max(240),
    couponFromStep: z.boolean().optional(),
    ctaLabel: z.string().max(80).optional(),
    ctaUrl: z.string().max(500).optional(),
    expiresInMinutes: z.number().int().positive().max(60 * 24 * 90).optional(),
    isServiceNotice: z.boolean().optional(),
});
async function hasPortalAccount(deps: StepDeps, subjectEntityId: string): Promise<boolean> {
    try {
        const rows = await deps.em.execute<Array<{
            id: string;
        }>>(`select id from ${CUSTOMER_USERS}
        where person_entity_id = ? and tenant_id = ? and organization_id = ?
        limit 1`, [subjectEntityId, deps.scope.tenantId, deps.scope.organizationId]);
        return Boolean(rows[0]?.id);
    }
    catch {
        return false;
    }
}
export const sendPortalMessageStep: StepHandler<StepDeps> = {
    type: 'send_portal_message',
    labelKey: 'marketing_automation.step.send_portal_message.label',
    descriptionKey: 'marketing_automation.step.send_portal_message.description',
    icon: 'message-square',
    paramsSchema: sendPortalMessageParamsSchema,
    uiFields: [],
    async execute(ctx: AutomationContext, rawParams, deps: StepDeps) {
        const params = sendPortalMessageParamsSchema.parse(rawParams ?? {});
        if (!ctx.subjectEntityId)
            return { status: 'skipped', detail: 'no subject' };
        const capabilities = await readCapabilities(deps.em);
        if (!capabilities.portal)
            return { status: 'skipped', detail: 'skipped: no_portal_account' };
        if (!(await hasPortalAccount(deps, ctx.subjectEntityId))) {
            return { status: 'skipped', detail: 'skipped: no_portal_account' };
        }
        const preference = await findOneWithDecryption(deps.em, MarketingContactPreference, {
            ...deps.scope,
            subjectEntityId: ctx.subjectEntityId,
        }, undefined, deps.scope);
        const service = params.isServiceNotice === true || params.variant === 'info';
        if (!service) {
            if (preference?.consentPortal === 'unsubscribed') {
                return { status: 'skipped', detail: 'skipped: portal_opt_out' };
            }
            if (preference?.snoozedUntil && preference.snoozedUntil.getTime() > deps.now.getTime()) {
                return { status: 'skipped', detail: 'skipped: snoozed' };
            }
        }
        const coupon = ctx.coupon && typeof ctx.coupon === 'object' ? ctx.coupon as {
            code?: string;
        } : null;
        const title = interpolate(params.title, ctx as Record<string, unknown>, 'text');
        const body = interpolate(params.body, ctx as Record<string, unknown>, 'text');
        const expiresIn = params.expiresInMinutes ?? SEND_PORTAL_MESSAGE_DEFAULTS.expiresInMinutes;
        const row = deps.em.create(MarketingPortalMessage, {
            tenantId: deps.scope.tenantId,
            organizationId: deps.scope.organizationId,
            customerId: ctx.subjectEntityId,
            campaignId: ctx.campaignId ?? null,
            runId: ctx.runId ?? null,
            placement: params.placement ?? SEND_PORTAL_MESSAGE_DEFAULTS.placement,
            variant: params.variant ?? SEND_PORTAL_MESSAGE_DEFAULTS.variant,
            title,
            body,
            ctaLabel: params.ctaLabel ?? null,
            ctaUrl: params.ctaUrl ?? null,
            couponCode: params.couponFromStep === false ? null : coupon?.code ?? null,
            priority: PRIORITY_RANK[params.priority ?? SEND_PORTAL_MESSAGE_DEFAULTS.priority],
            isServiceNotice: service,
            expiresAt: new Date(deps.now.getTime() + expiresIn * 60000),
            impressions: 0,
            createdAt: deps.now,
        });
        deps.em.persist(row);
        await deps.em.flush();
        return { status: 'done', detail: `portal message ${row.id}` };
    },
};
