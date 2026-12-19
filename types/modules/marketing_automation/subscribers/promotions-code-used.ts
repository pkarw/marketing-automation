import type { EntityManager } from "@mikro-orm/postgresql";
import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
import { markCouponRedeemed } from "../lib/coupons.js";
export const metadata = {
    event: 'promotions.code.used',
    persistent: true,
    id: 'marketing_automation:promotions-code-used',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    const code = typeof payload.code === 'string' ? payload.code : typeof payload.codeString === 'string' ? payload.codeString : null;
    const tenantId = typeof payload.tenantId === 'string' ? payload.tenantId : null;
    const organizationId = typeof payload.organizationId === 'string' ? payload.organizationId : null;
    if (code && tenantId && organizationId) {
        try {
            const em = ctx.resolve<EntityManager>('em');
            await markCouponRedeemed(em, { tenantId, organizationId }, code, typeof payload.orderId === 'string' ? payload.orderId : null, null, null, new Date());
        }
        catch {
            // Redemption bookkeeping must not block campaign dispatch.
        }
    }
    await forwardEventToCampaigns('promotions.code.used', payload, ctx);
}
