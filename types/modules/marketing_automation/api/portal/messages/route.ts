import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingPortalMessage } from "../../../data/entities.js";
import { pickPortalMessage } from "../../../lib/engine/portal-message.js";
import { resolvePortalCustomer } from "../../../lib/portal-auth.js";
const routeMetadata = {
    GET: {
        requireAuth: false,
        requireCustomerAuth: true,
        requireCustomerFeatures: ['portal.marketing.messages.view'],
    },
};
export const metadata = routeMetadata;
export async function GET(req: Request) {
    const resolved = await resolvePortalCustomer(req, ['portal.marketing.messages.view']);
    if ('error' in resolved) {
        const status = resolved.error.status;
        return NextResponse.json({ ok: false, error: status === 401 ? 'Unauthorized' : 'This account is not linked to a person record' }, { status });
    }
    const placement = new URL(req.url).searchParams.get('placement') === 'home' ? 'home' : 'dashboard';
    const em = resolved.container.resolve<EntityManager>('em');
    const rows = await findWithDecryption(em, MarketingPortalMessage, {
        ...resolved.scope,
        customerId: resolved.subjectEntityId,
    }, { orderBy: { createdAt: 'DESC' }, limit: 50 }, resolved.scope);
    const picked = pickPortalMessage(rows.map((row) => ({
        id: row.id,
        priority: row.priority,
        createdAt: row.createdAt,
        placement: row.placement,
        expiresAt: row.expiresAt ?? null,
        dismissedAt: row.dismissedAt ?? null,
        clickedAt: row.clickedAt ?? null,
    })), placement, new Date());
    const message = picked ? rows.find((row) => row.id === picked.id) ?? null : null;
    return NextResponse.json({
        ok: true,
        message: message ? {
            id: message.id,
            variant: message.variant,
            title: message.title,
            body: message.body,
            ctaLabel: message.ctaLabel ?? null,
            ctaUrl: message.ctaUrl ?? null,
            couponCode: message.couponCode ?? null,
            isServiceNotice: message.isServiceNotice,
        } : null,
    });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read portal/messages",
    methods: {
        GET: {
            summary: "Read portal/messages",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 429, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
