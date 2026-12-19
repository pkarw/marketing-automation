import type { EntityManager } from "@mikro-orm/postgresql";
import { clawbackOrderPoints } from "../lib/loyalty.js";
import { SALES_ORDERS, SALES_RETURN_LINES, SALES_RETURNS } from "../lib/external/tables.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'sales.return.created',
    persistent: true,
    id: 'marketing_automation:loyalty-return-created',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    const tenantId = typeof payload.tenantId === 'string' ? payload.tenantId : '';
    const organizationId = typeof payload.organizationId === 'string' ? payload.organizationId : '';
    const returnId = typeof payload.id === 'string' ? payload.id : '';
    if (!tenantId || !organizationId || !returnId)
        return;
    const rootEm = ctx.resolve<EntityManager>('em');
    const em = typeof rootEm.fork === 'function' ? rootEm.fork() : rootEm;
    try {
        const rows = await em.execute<Array<{
            order_id: string;
            customer_entity_id: string | null;
            paid: string;
            returned: string;
        }>>(`select r.order_id, o.customer_entity_id, o.grand_total_gross_amount::text as paid,
              coalesce(sum(l.quantity_returned * l.unit_price_net), 0)::text as returned
         from ${SALES_RETURNS} r
         join ${SALES_ORDERS} o on o.id = r.order_id
         left join ${SALES_RETURN_LINES} l on l.return_id = r.id
        where r.id = ? and r.tenant_id = ? and r.organization_id = ?
        group by r.order_id, o.customer_entity_id, o.grand_total_gross_amount
        limit 1`, [returnId, tenantId, organizationId]);
        const row = rows[0];
        if (!row?.customer_entity_id)
            return;
        const paid = Number(row.paid);
        const remaining = Math.max(0, paid - Number(row.returned));
        await clawbackOrderPoints(em, { tenantId, organizationId }, {
            subjectEntityId: row.customer_entity_id,
            orderId: row.order_id,
            originalPaid: paid,
            remainingPaid: remaining,
            now: new Date(),
        });
    }
    catch {
        // sales/returns optional
    }
}
