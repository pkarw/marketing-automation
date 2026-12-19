import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { NextResponse } from "next/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { mayReadSubjectPii, readPathUuid } from "../../../shared.js";
import { commandJsonResponse, executeMarketingCommand } from "../../../command-route.js";
/**
 * Sends one real message, to the author, so they can see what they wrote.
 *
 * **It can only ever send to the caller's own address.** The recipient is taken from the authenticated
 * session and the request cannot name one: a "send a test to this address" endpoint is a spam relay with
 * a campaign editor attached, whoever holds the feature.
 *
 * Rendered through the SAME function a real send uses, because the entire value of a test send is that
 * what the author sees is what the customer will get. Untracked, deliberately: a test has no run, and
 * counting the author's own opens as engagement would corrupt the campaign's figures.
 */
const routeMetadata = {
    /**
     * The DECLARED send-level feature, not a `campaigns.`-namespaced one.
     *
     * Feature matching is by prefix, so `marketing_automation.campaigns.*` — a plausible grant for somebody who
     * authors campaigns — satisfied `campaigns.test_dispatch` while never satisfying the declared
     * `marketing_automation.test_dispatch`. The typo therefore handed the "sends a real message" level to the
     * authoring level, which is exactly the separation `acl.ts` states it is keeping.
     */
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.test_dispatch'] },
};
export const metadata = routeMetadata;
const bodySchema = z.object({
    stepId: z.string().min(1),
    /** Optional: render with a real customer's data rather than with an empty context. */
    subjectEntityId: z.string().uuid().optional(),
    /** Which broadcast A/B variant to render. Absent sends the step as stored. */
    variantId: z.string().trim().min(1).max(40).optional(),
});
function readCampaignId(req: Request): string | null {
    // .../campaigns/<id>/test-send
    return readPathUuid(req, 2);
}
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
    const recipient = typeof auth.email === 'string' ? auth.email.trim() : '';
    if (!recipient) {
        // Without an address on the session there is nowhere safe to send: the request is not allowed to
        // supply one.
        return NextResponse.json({ error: 'Your account has no email address', code: 'marketing_automation.errors.noTestRecipient' }, { status: 400 });
    }
    const campaignId = readCampaignId(req);
    if (!campaignId)
        return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    const container = await createRequestContainer();
    /**
     * Rendering FOR a named customer needs the grant that protects them.
     *
     * `marketing_automation.test_dispatch` says somebody may send a test message; `customers.people.view`
     * says they may read the CRM. Without this gate, holding the first alone was enough to have the module
     * build any customer's subject document, interpolate it and mail the result to the caller's own address.
     */
    const mayReadSubject = parsed.data.subjectEntityId ? await mayReadSubjectPii(container, auth) : false;
    const executed = await executeMarketingCommand<Record<string, unknown>>({
        req, container, auth,
        commandId: 'marketing_automation.operations.test_send',
        input: {
            campaignId,
            stepId: parsed.data.stepId,
            variantId: parsed.data.variantId,
            subjectEntityId: parsed.data.subjectEntityId,
            recipient,
            mayReadSubject,
        },
        resourceKind: 'marketing_automation.campaign',
        resourceId: campaignId,
        operation: 'custom',
    });
    if ('response' in executed)
        return executed.response;
    const { campaignId: _campaignId, ...result } = executed.result;
    return commandJsonResponse(result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run campaigns/id/test-send",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        POST: {
            summary: "Send one real test message for a step",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: bodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
