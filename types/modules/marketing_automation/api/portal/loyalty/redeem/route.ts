import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { redeemReward } from "../../../../lib/loyalty.js";
import { enforceMarketingRateLimit, portalRateLimitConfig } from "../../../../lib/rate-limit.js";
import { readBoundedJson } from "../../../../lib/bounded-json.js";
import { markPrimarySticky } from "../../../../lib/concurrency.js";
import { resolvePortalCustomer } from "../../../../lib/portal-auth.js";
export const metadata = {
    POST: {
        requireAuth: false,
        requireCustomerAuth: true,
        requireCustomerFeatures: ['portal.marketing.loyalty.redeem'],
    },
};
const bodySchema = z.object({ rewardId: z.string().uuid() });
export async function POST(req: Request) {
    const resolved = await resolvePortalCustomer(req, ['portal.marketing.loyalty.redeem']);
    if ('error' in resolved)
        return resolved.error;
    const limited = await enforceMarketingRateLimit({
        req,
        container: resolved.container,
        config: portalRateLimitConfig,
        namespace: 'portal-loyalty-redeem',
        credential: resolved.subjectEntityId,
        errorMessage: 'Too many redemption attempts',
        posture: 'fail-closed',
    });
    if (limited)
        return limited;
    const bounded = await readBoundedJson(req);
    if (!bounded.ok)
        return bounded.response;
    const parsed = bodySchema.safeParse(bounded.value);
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    const em = resolved.container.resolve<EntityManager>('em');
    const result = await redeemReward(em, resolved.scope, {
        subjectEntityId: resolved.subjectEntityId,
        rewardId: parsed.data.rewardId,
        now: new Date(),
    });
    markPrimarySticky();
    if ('error' in result)
        return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ code: result.code, availablePoints: result.account.availablePoints });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run portal/loyalty/redeem",
    methods: {
        POST: {
            summary: "Create or run portal/loyalty/redeem",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: bodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 429, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
