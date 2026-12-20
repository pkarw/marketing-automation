import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { createHmac } from "node:crypto";
import type { EntityManager } from "@mikro-orm/postgresql";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { timingSafeEqualText } from "../../../lib/timing-safe.js";
import { handleWhatsappInbound } from "../../../lib/omnichannel.js";
import { readWhatsappCredentials } from "../../../lib/omnichannel-credentials.js";
import { v100OpenApi } from "../../v100-route.js";
import { enforceMarketingRateLimit, optOutRateLimitConfig } from "../../../lib/rate-limit.js";
import { readBoundedText } from "../../../lib/bounded-json.js";
export const metadata = {
    GET: { requireAuth: false },
    POST: { requireAuth: false },
};
export async function GET(req: Request) {
    const container = await createRequestContainer();
    const limited = await enforceMarketingRateLimit({
        req,
        container,
        config: optOutRateLimitConfig,
        namespace: 'whatsapp-webhook',
        credential: new URL(req.url).pathname,
        errorMessage: 'Too many webhook deliveries',
        posture: 'fail-closed',
    });
    if (limited)
        return limited;
    const url = new URL(req.url);
    const mode = url.searchParams.get('hub.mode');
    const token = url.searchParams.get('hub.verify_token') ?? '';
    const challenge = url.searchParams.get('hub.challenge') ?? '';
    if (mode !== 'subscribe' || !token)
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    return new NextResponse(challenge, { status: 200 });
}
export async function POST(req: Request) {
    const container = await createRequestContainer();
    const limited = await enforceMarketingRateLimit({
        req,
        container,
        config: optOutRateLimitConfig,
        namespace: 'whatsapp-webhook',
        credential: new URL(req.url).pathname,
        errorMessage: 'Too many webhook deliveries',
        posture: 'fail-closed',
    });
    if (limited)
        return limited;
    const bounded = await readBoundedText(req);
    if (!bounded.ok)
        return bounded.response;
    const raw = bounded.text;
    const signature = req.headers.get('x-hub-signature-256') ?? '';
    try {
        const em = container.resolve<EntityManager>('em');
        const tenantId = req.headers.get('x-om-tenant-id') ?? '';
        const organizationId = req.headers.get('x-om-organization-id') ?? '';
        if (tenantId && organizationId) {
            const creds = await readWhatsappCredentials(em, { tenantId, organizationId }).catch(() => null);
            if (creds?.appSecret) {
                const expected = `sha256=${createHmac('sha256', creds.appSecret).update(raw).digest('hex')}`;
                if (!timingSafeEqualText(signature, expected)) {
                    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
                }
            }
            const body = JSON.parse(raw || '{}') as {
                text?: string;
            };
            await handleWhatsappInbound(em, { tenantId, organizationId }, body.text ?? '');
        }
    }
    catch {
        // Public ingest never leaks whether a tenant matched.
    }
    return NextResponse.json({ ok: true });
}
export const openApi: OpenApiRouteDoc = v100OpenApi({
    summary: 'WhatsApp webhook verify and ingest',
    methods: {
        GET: {
            summary: 'Verify WhatsApp webhook',
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        POST: {
            summary: 'Ingest WhatsApp webhook',
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: marketingJsonBodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
});
