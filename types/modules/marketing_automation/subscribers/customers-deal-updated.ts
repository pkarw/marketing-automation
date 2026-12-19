import type { EntityManager } from "@mikro-orm/postgresql";
import { loadDealSnapshot } from "../lib/crm/deal-read.js";
import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'customers.deal.updated',
    persistent: true,
    id: 'marketing_automation:deal-updated',
};
/**
 * `customers.deal.updated` is the only event core emits for an edit.
 *
 * The payload is the id and the scope. The current row says whether the edit moved the stage
 * (`customer_deal_stage_transitions.is_active` landed in the last two minutes) or closed the deal.
 * Won and lost already have their own events, so this subscriber does not emit them again.
 */
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await forwardEventToCampaigns('customers.deal.updated', payload, ctx);
    const dealId = typeof payload.id === 'string' ? payload.id : '';
    const tenantId = typeof payload.tenantId === 'string' ? payload.tenantId : '';
    const organizationId = typeof payload.organizationId === 'string' ? payload.organizationId : '';
    if (!dealId || !tenantId || !organizationId)
        return;
    const rootEm = ctx.resolve<EntityManager>('em');
    const em = typeof rootEm.fork === 'function' ? rootEm.fork() : rootEm;
    const deal = await loadDealSnapshot(em, dealId, { tenantId, organizationId });
    if (!deal?.stageChanged || deal.outcome !== 'open')
        return;
    await forwardEventToCampaigns('customers.deal.stage_changed', payload, ctx);
}
