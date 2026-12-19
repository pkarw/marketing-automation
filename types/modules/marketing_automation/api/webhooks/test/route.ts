import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { assertPublicHttpUrl, SsrfError } from "../../../lib/ssrf-guard.js";
import { interpolate } from "../../../lib/interpolate.js";
import { resolveWebhookSecret } from "../../../lib/webhook-secrets.js";
import { fetchPublicHttp } from "../../../lib/safe-fetch.js";
import { readBoundedJson } from "../../../lib/bounded-json.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.test_dispatch'] },
};
const bodySchema = z.object({
    method: z.enum(['GET', 'POST', 'PUT', 'PATCH']).default('POST'),
    url: z.string().min(1),
    headers: z.record(z.string(), z.string()).default({}),
    body: z.unknown().optional(),
    auth: z.object({
        type: z.enum(['none', 'bearer', 'api_key', 'basic']).default('none'),
        secretName: z.string().max(80).optional(),
        headerName: z.string().max(80).optional(),
    }).optional(),
});
function applyAuth(headers: Record<string, string>, auth: z.infer<typeof bodySchema>['auth']) {
    if (!auth || auth.type === 'none' || !auth.secretName)
        return headers;
    const secret = resolveWebhookSecret(auth.secretName);
    if (!secret)
        return headers;
    if (auth.type === 'bearer')
        headers.authorization = `Bearer ${secret}`;
    if (auth.type === 'basic')
        headers.authorization = `Basic ${Buffer.from(secret).toString('base64')}`;
    if (auth.type === 'api_key')
        headers[auth.headerName || 'x-api-key'] = secret;
    return headers;
}
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const bounded = await readBoundedJson(req);
    if (!bounded.ok)
        return bounded.response;
    const parsed = bodySchema.safeParse(bounded.value);
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    const url = interpolate(parsed.data.url, { customer: { firstName: 'Ada' } }, 'text');
    try {
        await assertPublicHttpUrl(url);
    }
    catch (error) {
        if (error instanceof SsrfError)
            return NextResponse.json({ error: 'Webhook URL is blocked' }, { status: 400 });
        throw error;
    }
    const headers = applyAuth({ 'content-type': 'application/json', ...parsed.data.headers }, parsed.data.auth);
    try {
        const response = await fetchPublicHttp(url, {
            method: parsed.data.method,
            headers,
            body: parsed.data.method === 'GET' ? undefined : JSON.stringify(parsed.data.body ?? {}),
        });
        const text = await response.text();
        return NextResponse.json({ status: response.status, body: text.slice(0, 4000) });
    }
    catch (error) {
        if (error instanceof SsrfError)
            return NextResponse.json({ error: 'Webhook URL is blocked' }, { status: 400 });
        return NextResponse.json({ error: 'Webhook request failed' }, { status: 502 });
    }
}
