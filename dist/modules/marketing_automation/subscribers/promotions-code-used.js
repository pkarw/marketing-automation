import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import { markCouponRedeemed } from "../lib/coupons.js";
import { MarketingLoyaltyRedemption } from "../data/entities.js";
export const metadata = {
    event: 'promotions.code.used',
    persistent: true,
    id: 'marketing_automation:promotions-code-used',
};
export default async function handle(payload, ctx) {
    const code = typeof payload.code === 'string' ? payload.code : typeof payload.codeString === 'string' ? payload.codeString : null;
    const tenantId = typeof payload.tenantId === 'string' ? payload.tenantId : null;
    const organizationId = typeof payload.organizationId === 'string' ? payload.organizationId : null;
    if (code && tenantId && organizationId) {
        try {
            const em = ctx.resolve('em');
            await markCouponRedeemed(em, { tenantId, organizationId }, code, typeof payload.orderId === 'string' ? payload.orderId : null, null, null, new Date());
            const redemption = await em.findOne(MarketingLoyaltyRedemption, { tenantId, organizationId, couponCode: code });
            if (redemption) {
                redemption.status = 'used';
                await em.flush();
            }
        }
        catch {
            // Redemption bookkeeping must not block campaign dispatch.
        }
    }
    await forwardEventToCampaigns('promotions.code.used', payload, ctx);
}
