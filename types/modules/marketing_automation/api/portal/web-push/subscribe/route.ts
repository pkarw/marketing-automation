import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { resolvePortalCustomer } from "../../../../lib/portal-auth.js";
import { savePushSubscription } from "../../../../lib/omnichannel.js";
export const metadata = {
    POST: {
        requireAuth: false,
        requireCustomerAuth: true,
        requireCustomerFeatures: ['portal.marketing.messages.manage'],
    },
};
export async function POST(req: Request) {
    const resolved = await resolvePortalCustomer(req, ['portal.marketing.messages.manage']);
    if ('error' in resolved) {
        const status = resolved.error.status;
        return NextResponse.json({ ok: false, error: status === 401 ? 'Unauthorized' : 'This account is not linked to a person record' }, { status });
    }
    const body = await req.json().catch(() => ({})) as {
        endpoint?: string;
        p256dh?: string;
        auth?: string;
        browserFamily?: string;
        deviceClass?: string;
    };
    if (!body.endpoint || !body.p256dh || !body.auth) {
        return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }
    const em = resolved.container.resolve<EntityManager>('em');
    const row = await savePushSubscription(em, resolved.scope, {
        customerId: resolved.subjectEntityId,
        endpoint: body.endpoint,
        p256dh: body.p256dh,
        auth: body.auth,
        browserFamily: body.browserFamily ?? null,
        deviceClass: body.deviceClass ?? null,
    });
    return NextResponse.json({ ok: true, id: row.id, subjectEntityId: resolved.subjectEntityId });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: 'Save a customer Web Push subscription',
    methods: {
        POST: {
            summary: 'Save a customer Web Push subscription',
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: marketingJsonBodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
