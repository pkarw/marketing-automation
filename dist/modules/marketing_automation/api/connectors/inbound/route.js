import { NextResponse } from "next/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { enforceMarketingRateLimit, inboundRateLimitConfig } from "../../../lib/rate-limit.js";
import { findConnectorByInboundToken } from "../../../lib/integrations/ecosystem.js";
export const metadata = { POST: { requireAuth: false } };
export async function POST(req) {
    const token = new URL(req.url).searchParams.get('token') ?? '';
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
    if (!token)
        return NextResponse.json({ accepted: true });
    const em = container.resolve('em');
    const connector = await findConnectorByInboundToken(em, token);
    if (!connector || connector.paused || connector.status === 'disconnected') {
        return NextResponse.json({ accepted: true });
    }
    return NextResponse.json({ accepted: true, tenantScoped: true });
}
