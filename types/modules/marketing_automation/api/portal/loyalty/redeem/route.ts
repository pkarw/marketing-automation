import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { getCustomerAuthFromRequest } from "@open-mercato/core/modules/customer_accounts/lib/customerAuth";
import { redeemReward } from "../../../../lib/loyalty.js";
import { enforceMarketingRateLimit, portalRateLimitConfig } from "../../../../lib/rate-limit.js";
import { readBoundedJson } from "../../../../lib/bounded-json.js";
import { markPrimarySticky } from "../../../../lib/concurrency.js";
export const metadata = {
    POST: { requireCustomerAuth: true, requireCustomerFeatures: ['portal.marketing.loyalty.redeem'] },
};
const bodySchema = z.object({ rewardId: z.string().uuid() });
export async function POST(req: Request) {
    const auth = await getCustomerAuthFromRequest(req);
    if (!auth)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!auth.personEntityId || !auth.tenantId || !auth.orgId) {
        return NextResponse.json({ error: 'This account is not linked to a person record', code: 'marketing_automation.errors.portalNotLinked' }, { status: 403 });
    }
    const container = await createRequestContainer();
    const limited = await enforceMarketingRateLimit({
        req,
        container,
        config: portalRateLimitConfig,
        namespace: 'portal-loyalty-redeem',
        credential: auth.personEntityId,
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
    const em = container.resolve<EntityManager>('em');
    const result = await redeemReward(em, { tenantId: auth.tenantId, organizationId: auth.orgId }, {
        subjectEntityId: auth.personEntityId,
        rewardId: parsed.data.rewardId,
        now: new Date(),
    });
    markPrimarySticky();
    if ('error' in result)
        return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ code: result.code, availablePoints: result.account.availablePoints });
}
