import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { fetchProviderExport } from "../../../lib/migration-studio.js";
import { readMigrationApiKey } from "../../../lib/migration-credentials.js";
import { resolveStaffScope, v012OpenApi } from "../../v012-route.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.migrations.execute'] },
};
export async function POST(req: Request) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    const body = await req.json().catch(() => ({})) as {
        provider?: string;
        apiKey?: string;
    };
    const provider = body.provider;
    if (provider !== 'klaviyo' && provider !== 'mailchimp' && provider !== 'brevo' && provider !== 'hubspot') {
        return NextResponse.json({ error: 'Invalid provider' }, { status: 400 });
    }
    try {
        const apiKey = body.apiKey || await readMigrationApiKey(resolved.em, resolved.scope, provider);
        if (!apiKey)
            return NextResponse.json({ ok: false, error: 'missing_api_key' }, { status: 400 });
        await fetchProviderExport(provider, apiKey);
        return NextResponse.json({ ok: true });
    }
    catch (error) {
        const code = error instanceof Error ? error.message : 'provider_unavailable';
        return NextResponse.json({ ok: false, error: code === 'invalid_api_key' ? 'invalid_api_key' : 'provider_unavailable' }, { status: 400 });
    }
}
export const openApi: OpenApiRouteDoc = v012OpenApi({
    summary: 'Test a migration provider connection',
    methods: { POST: {
            summary: 'Test a migration provider connection',
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: marketingJsonBodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        } },
});
