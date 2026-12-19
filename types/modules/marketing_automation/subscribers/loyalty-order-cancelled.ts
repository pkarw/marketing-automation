import type { EntityManager } from "@mikro-orm/postgresql";
import { SalesOrder } from "@open-mercato/core/modules/sales/data/entities";
import { clawbackOrderPoints } from "../lib/loyalty.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'sales.order.cancelled',
    persistent: true,
    id: 'marketing_automation:loyalty-order-cancelled',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    const tenantId = typeof payload.tenantId === 'string' ? payload.tenantId : '';
    const organizationId = typeof payload.organizationId === 'string' ? payload.organizationId : '';
    const orderId = typeof payload.id === 'string' ? payload.id : typeof payload.orderId === 'string' ? payload.orderId : '';
    if (!tenantId || !organizationId || !orderId)
        return;
    const em = ctx.resolve<EntityManager>('em');
    const order = await em.findOne(SalesOrder, { id: orderId, tenantId, organizationId, deletedAt: null });
    if (!order?.customerEntityId)
        return;
    const paid = Number(order.grandTotalGrossAmount ?? 0);
    await clawbackOrderPoints(em, { tenantId, organizationId }, {
        subjectEntityId: order.customerEntityId,
        orderId,
        originalPaid: paid,
        remainingPaid: 0,
        now: new Date(),
    });
}
