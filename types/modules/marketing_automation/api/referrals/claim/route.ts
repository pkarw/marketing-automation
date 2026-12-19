import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { mayReadSubjectPii } from "../../shared.js";
import { commandJsonResponse, executeMarketingCommand } from "../../command-route.js";
/**
 * Records that a customer arrived on somebody else's referral code.
 *
 * Authenticated, and that is a deliberate limit. A public endpoint here would let anybody attach any customer
 * to any code, which is a reward-fraud machine — so a storefront claims through its own backend, or an
 * inbound hook does, and both already hold a credential. When a storefront lands in the platform this is the
 * endpoint it calls.
 */
const routeMetadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export const metadata = routeMetadata;
const bodySchema = z.object({
    code: z.string().trim().min(1).max(40),
    customerId: z.string().uuid(),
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
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        const issue = parsed.error.issues[0];
        return NextResponse.json({
            error: issue ? `${issue.path.join('.') || 'payload'}: ${issue.message}` : 'Invalid payload',
            code: 'marketing_automation.validation.invalidPayload',
        }, { status: 400 });
    }
    const container = await createRequestContainer();
    if (!await mayReadSubjectPii(container, auth)) {
        return NextResponse.json({ error: 'Reading this customer needs the customers.people.view permission', code: 'marketing_automation.errors.subjectReadForbidden' }, { status: 403 });
    }
    const executed = await executeMarketingCommand<{
        claimed: true;
    }>({
        req, container, auth,
        commandId: 'marketing_automation.referrals.claim',
        input: parsed.data,
        resourceKind: 'marketing_automation.referral_redemption',
        resourceId: parsed.data.customerId,
        operation: 'custom',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run referrals/claim",
    methods: {
        POST: {
            summary: "Claim a referral code for a customer",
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
