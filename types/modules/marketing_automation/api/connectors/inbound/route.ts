import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { enforceMarketingRateLimit, inboundRateLimitConfig } from "../../../lib/rate-limit.js";
import { findConnectorByInboundToken } from "../../../lib/integrations/ecosystem.js";
import { readBoundedJson } from "../../../lib/bounded-json.js";
export const metadata = { POST: { requireAuth: false } };
function readInboundToken(req: Request): string {
    const headerToken = req.headers.get('x-inbound-token')
        ?? req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
        ?? null;
    const queryToken = new URL(req.url).searchParams.get('token');
    return (headerToken || queryToken || '').trim();
}
export async function POST(req: Request) {
    const token = readInboundToken(req);
    const container = await createRequestContainer();
    const limited = await enforceMarketingRateLimit({
        req,
        container,
        config: inboundRateLimitConfig,
        namespace: 'ecosystem-inbound',
        credential: token || new URL(req.url).pathname,
        errorMessage: 'Too many inbound automation requests',
        posture: 'fail-closed',
    });
    if (limited)
        return limited;
    const body = await readBoundedJson(req);
    if (!body.ok)
        return body.response;
    if (!token)
        return NextResponse.json({ accepted: true });
    const em = container.resolve<EntityManager>('em').fork();
    const connector = await findConnectorByInboundToken(em, token);
    if (!connector || connector.paused || connector.status === 'disconnected') {
        return NextResponse.json({ accepted: true });
    }
    return NextResponse.json({ accepted: true, tenantScoped: true });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: 'Receive a signed inbound automation event',
    methods: {
        POST: {
            summary: 'Accept an inbound n8n, Make or Zapier event',
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: marketingJsonBodySchema },
            responses: [{ status: 200, description: 'Accepted', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 413, description: 'Error', schema: marketingErrorSchema },
                { status: 429, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
