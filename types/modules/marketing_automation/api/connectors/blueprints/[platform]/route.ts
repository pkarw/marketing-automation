import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireMarketingScope } from "../../../../lib/integrations/scope.js";
import { buildBlueprint } from "../../../../lib/integrations/ecosystem.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.view'] },
};
function readPlatform(req: Request): string {
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    return parts[parts.length - 1] ?? '';
}
export async function GET(req: Request) {
    const ctx = await requireMarketingScope(req);
    if ('error' in ctx)
        return ctx.error;
    const platform = readPlatform(req);
    if (platform !== 'n8n' && platform !== 'make' && platform !== 'zapier') {
        return NextResponse.json({ error: 'Unknown platform' }, { status: 404 });
    }
    const inboundUrl = new URL(req.url).searchParams.get('inboundUrl') ?? `${new URL(req.url).origin}/api/marketing_automation/connectors/inbound`;
    const events = (new URL(req.url).searchParams.get('events') ?? 'lead_captured,form_submitted').split(',').filter(Boolean);
    const blueprint = buildBlueprint(platform, inboundUrl, events);
    return NextResponse.json({ platform, blueprint, inboundHeader: 'X-Inbound-Token' });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: 'Download an n8n, Make or Zapier blueprint',
    pathParams: z.object({ platform: z.enum(['n8n', 'make', 'zapier']) }),
    methods: {
        GET: {
            summary: 'Return a downloadable automation blueprint',
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
