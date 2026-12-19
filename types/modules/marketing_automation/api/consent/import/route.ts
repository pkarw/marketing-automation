import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { createLogger } from "@open-mercato/shared/lib/logger";
import { parseSuppressionCsv } from "../../../lib/engine/csv-emails.js";
import { readBoundedBody } from "../../../lib/inbound.js";
import { commandJsonResponse, executeMarketingCommand } from "../../command-route.js";
/**
 * Importing a suppression list from another tool.
 *
 * A shop leaving Mailchimp, Klaviyo or a spreadsheet arrives with a list of people who must never be mailed
 * again, and honouring it is the first thing they need. Recording one such decision has been possible since the
 * operator consent endpoint existed; doing it four thousand times by hand has not.
 *
 * **It can only ever SUPPRESS.** There is no way to import "subscribed", and that is the central decision here
 * rather than a missing feature: a CSV is not consent. Nobody in that file agreed to anything in this system, and
 * an import that could mark people as subscribed would manufacture the exact evidence a shop may one day have to
 * substantiate. Taking somebody off a list needs no such evidence, which is why this direction is safe and the
 * other is not.
 *
 * Gated by `marketing_automation.consent.manage`, like the single-customer endpoint: whoever answers the phone
 * should be able to honour these requests without also being able to author campaigns.
 */
const routeMetadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.consent.manage'] },
};
export const metadata = routeMetadata;
const logger = createLogger('marketing_automation');
/**
 * A suppression list is bigger than a hook payload, and still bounded.
 *
 * Two megabytes is roughly sixty thousand addresses — more than any reasonable single import — and the row cap
 * below is the real limit, because every accepted row is a database write inside one request.
 */
const MAX_CSV_BYTES = 2 * 1024 * 1024;
/**
 * Addresses applied per request.
 *
 * Deliberately modest: the lookup decrypts candidate rows and each match is a write, so a request that accepted
 * fifty thousand would be a migration pretending to be an HTTP call. A larger file is imported in parts, and the
 * response says plainly that it was cut rather than reporting success over a fraction.
 */
const MAX_IMPORT_ROWS = 2000;
const bodySchema = z.object({
    /** The file's contents. Sent as JSON rather than multipart so the reason travels with it in one payload. */
    csv: z.string().min(1),
    /** Where the list came from, in the operator's words. Recorded on every row it suppresses. */
    reason: z.string().trim().min(1).max(200),
});
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    /**
     * A scope that cannot be resolved is a 400, never a 401.
     *
     * `apiFetch` reads 401 as an expired session: it refreshes, succeeds, returns to the same page and
     * refreshes again — so answering 401 for "All organizations" did not fail, it looped for ever. The
     * resolver also recovers the actor's own organization where that is still the actor's tenant, which is
     * what keeps a super-admin's own configuration visible instead of unreachable.
     */
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const body = await readBoundedBody(req, MAX_CSV_BYTES);
    if (!body.ok)
        return NextResponse.json({ error: 'Payload too large' }, { status: 413 });
    let parsedBody: unknown = null;
    try {
        parsedBody = JSON.parse(body.text);
    }
    catch {
        return NextResponse.json({ error: 'Invalid JSON body', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const parsed = bodySchema.safeParse(parsedBody);
    if (!parsed.success) {
        const issue = parsed.error.issues[0];
        return NextResponse.json({
            error: issue ? `${issue.path.join('.') || 'payload'}: ${issue.message}` : 'Invalid payload',
            code: 'marketing_automation.validation.invalidPayload',
        }, { status: 400 });
    }
    const list = parseSuppressionCsv(parsed.data.csv, MAX_IMPORT_ROWS);
    if (list.emails.length === 0) {
        return NextResponse.json({ suppressed: 0, alreadySuppressed: 0, unmatched: 0, skipped: list.skipped, truncated: list.truncated });
    }
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<Record<string, unknown>>({
        req, container, auth,
        commandId: 'marketing_automation.consent.import',
        input: {
            emails: list.emails,
            reason: parsed.data.reason,
            skipped: list.skipped,
            truncated: list.truncated,
        },
        resourceKind: 'marketing_automation.consent_import',
        operation: 'custom',
    });
    if ('response' in executed)
        return executed.response;
    const { previous: _previous, ...result } = executed.result;
    logger.info('marketing suppression list imported', {
        actor: auth.sub,
        suppressed: result.suppressed,
        unmatched: result.unmatched,
        skipped: list.skipped,
        truncated: list.truncated,
        reason: parsed.data.reason,
    });
    return commandJsonResponse(result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run consent/import",
    methods: {
        POST: {
            summary: "Import a suppression list from another tool",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: bodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
