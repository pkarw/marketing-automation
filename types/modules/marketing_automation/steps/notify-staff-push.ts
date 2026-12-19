import { z } from "zod";
import { MarketingStaffPushThrottle } from "../data/entities.js";
import { readCapabilities } from "../lib/capabilities.js";
import { interpolate } from "../lib/interpolate.js";
import { NOTIFY_STAFF_PUSH_DEFAULTS } from "../lib/engine/portal-message.js";
import { CUSTOMER_ENTITIES, USER_DEVICES } from "../lib/external/tables.js";
import type { StepHandler } from "../lib/engine/registry.js";
import type { AutomationContext } from "../lib/engine/types.js";
import type { StepDeps } from "./deps.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export const notifyStaffPushParamsSchema = z.object({
    recipient: z.enum(['crm_owner', 'user', 'role']).optional(),
    userId: z.string().uuid().nullable().optional(),
    roleId: z.string().uuid().nullable().optional(),
    fallbackUserId: z.string().uuid().nullable().optional(),
    urgency: z.enum(['normal', 'urgent']).optional(),
    title: z.string().trim().min(1).max(65),
    body: z.string().trim().min(1).max(160),
    deepLink: z.enum(['person', 'company', 'deal', 'order']).optional(),
    throttleCount: z.number().int().min(1).max(20).optional(),
    throttleMinutes: z.number().int().positive().max(60 * 24 * 7).optional(),
});
async function resolveOwnerUserId(deps: StepDeps, subjectEntityId: string): Promise<string | null> {
    try {
        const rows = await deps.em.execute<Array<{
            owner_user_id: string | null;
        }>>(`select owner_user_id from ${CUSTOMER_ENTITIES}
        where id = ? and tenant_id = ? and organization_id = ? and deleted_at is null`, [subjectEntityId, deps.scope.tenantId, deps.scope.organizationId]);
        return rows[0]?.owner_user_id ?? null;
    }
    catch {
        return null;
    }
}
async function hasDevice(deps: StepDeps, userId: string): Promise<boolean> {
    try {
        const rows = await deps.em.execute<Array<{
            id: string;
        }>>(`select id from ${USER_DEVICES}
        where user_id = ? and tenant_id = ?
        limit 1`, [userId, deps.scope.tenantId]);
        return Boolean(rows[0]?.id);
    }
    catch {
        return false;
    }
}
export const notifyStaffPushStep: StepHandler<StepDeps> = {
    type: 'notify_staff_push',
    labelKey: 'marketing_automation.step.notify_staff_push.label',
    descriptionKey: 'marketing_automation.step.notify_staff_push.description',
    icon: 'bell',
    paramsSchema: notifyStaffPushParamsSchema,
    uiFields: [],
    async execute(ctx: AutomationContext, rawParams, deps: StepDeps) {
        const params = notifyStaffPushParamsSchema.parse(rawParams ?? {});
        const capabilities = await readCapabilities(deps.em);
        if (!capabilities.push_notifications) {
            return { status: 'skipped', detail: 'skipped: no_registered_device' };
        }
        let userId = params.recipient === 'user' ? params.userId ?? null : null;
        if (!userId && ctx.subjectEntityId)
            userId = await resolveOwnerUserId(deps, ctx.subjectEntityId);
        if (!userId)
            userId = params.fallbackUserId ?? null;
        if (!userId)
            return { status: 'skipped', detail: 'skipped: no_registered_device' };
        if (!(await hasDevice(deps, userId))) {
            return { status: 'skipped', detail: 'skipped: no_registered_device' };
        }
        const throttleMinutes = params.throttleMinutes ?? NOTIFY_STAFF_PUSH_DEFAULTS.throttleMinutes;
        const throttleCount = params.throttleCount ?? NOTIFY_STAFF_PUSH_DEFAULTS.throttleCount;
        if (ctx.subjectEntityId) {
            const existing = await findOneWithDecryption(deps.em, MarketingStaffPushThrottle, {
                ...deps.scope,
                userId,
                contactId: ctx.subjectEntityId,
            }, undefined, deps.scope);
            if (existing && existing.sentAt.getTime() > deps.now.getTime() - throttleMinutes * 60000 && existing.count >= throttleCount) {
                return { status: 'skipped', detail: 'skipped: throttled' };
            }
            if (existing) {
                existing.count = existing.sentAt.getTime() > deps.now.getTime() - throttleMinutes * 60000 ? existing.count + 1 : 1;
                existing.sentAt = deps.now;
            }
            else {
                deps.em.persist(deps.em.create(MarketingStaffPushThrottle, {
                    tenantId: deps.scope.tenantId,
                    organizationId: deps.scope.organizationId,
                    userId,
                    contactId: ctx.subjectEntityId,
                    count: 1,
                    sentAt: deps.now,
                }));
            }
            await deps.em.flush();
        }
        const title = interpolate(params.title, ctx as Record<string, unknown>, 'text').slice(0, 65);
        const body = interpolate(params.body, ctx as Record<string, unknown>, 'text').slice(0, 160);
        const deepLink = params.deepLink ?? NOTIFY_STAFF_PUSH_DEFAULTS.deepLink;
        const url = deepLink === 'company'
            ? `/backend/customers/companies/${ctx.subjectEntityId ?? ''}`
            : deepLink === 'deal'
                ? `/backend/customers/deals`
                : deepLink === 'order'
                    ? `/backend/sales/orders`
                    : `/backend/customers/people/${ctx.subjectEntityId ?? ''}`;
        try {
            const { sendCustomPush } = await import("@open-mercato/core/modules/push_notifications/lib/send-custom-push");
            await sendCustomPush({
                resolve: (name) => deps.container.resolve(name),
                tenantId: deps.scope.tenantId,
                organizationId: deps.scope.organizationId,
                userId,
                title,
                body,
                data: {
                    url,
                    entityType: deepLink,
                    entityId: ctx.subjectEntityId ?? '',
                },
                pushOptions: { priority: params.urgency === 'urgent' ? 'high' : 'normal' },
            });
        }
        catch {
            return { status: 'skipped', detail: 'skipped: no_registered_device' };
        }
        return { status: 'done', detail: `staff push to ${userId}` };
    },
};
