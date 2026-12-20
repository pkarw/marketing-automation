import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import { commandJsonResponse, executeMarketingCommand } from "../../command-route.js";
import { IANA_TIME_ZONES, loadTimezoneSettings, type TimezoneSettings } from "../../../lib/timezone-settings.js";
import { resolveStaffScope, v011OpenApi } from "../../v011-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.settings.manage'] },
    PUT: { requireAuth: true, requireFeatures: ['marketing_automation.settings.manage'] },
};
export async function GET(req: Request) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    const settings = await loadTimezoneSettings(resolved.container, resolved.scope);
    return NextResponse.json({ settings, timeZones: IANA_TIME_ZONES });
}
export async function PUT(req: Request) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    const body = await req.json().catch(() => null);
    const executed = await executeMarketingCommand<TimezoneSettings>({
        req,
        container: resolved.container,
        auth: resolved.auth,
        commandId: 'marketing_automation.settings.update_quiet_hours',
        input: body,
        resourceKind: 'marketing_automation.quiet_hours',
        operation: 'update',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = v011OpenApi({
    summary: 'Read or update quiet hours and timezone cascade',
    methods: {
        GET: {
            summary: 'Read quiet hours and timezone cascade',
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 401, description: 'Unauthorized', schema: marketingErrorSchema },
                { status: 403, description: 'Forbidden', schema: marketingErrorSchema },
            ],
        },
        PUT: {
            summary: 'Update quiet hours and timezone cascade',
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: marketingJsonBodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Invalid payload', schema: marketingErrorSchema },
                { status: 401, description: 'Unauthorized', schema: marketingErrorSchema },
                { status: 403, description: 'Forbidden', schema: marketingErrorSchema },
            ],
        },
    },
});
