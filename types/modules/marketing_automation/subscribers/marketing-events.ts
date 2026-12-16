import type { EntityManager } from "@mikro-orm/postgresql";
import { createQueue } from "@open-mercato/queue";
import { MarketingCampaignTrigger } from "../data/entities.js";
import { KNOWN_EVENT_TRIGGER_IDS } from "../lib/engine/triggers.js";
type EventPayload = Record<string, unknown> & {
    tenantId?: string | null;
    organizationId?: string | null;
};
type SubscriberContext = {
    resolve: <T = unknown>(name: string) => T;
    eventId?: string;
};
export const MARKETING_DISPATCH_QUEUE = 'marketing-automation-dispatch';
export const metadata = {
    event: '*',
    persistent: false,
    id: 'marketing_automation:event-dispatch-probe',
};
/**
 * Lightweight indexed probe: checks whether any enabled campaign listens on this
 * platform event before enqueuing a dispatch job, keeping zero-campaign overhead minimal.
 */
export default async function handle(payload: EventPayload, ctx: SubscriberContext): Promise<void> {
    const eventId = ctx.eventId;
    if (!eventId || !KNOWN_EVENT_TRIGGER_IDS.has(eventId))
        return;
    const tenantId = typeof payload.tenantId === 'string' ? payload.tenantId : null;
    const organizationId = typeof payload.organizationId === 'string' ? payload.organizationId : null;
    if (!tenantId || !organizationId)
        return;
    const em = ctx.resolve<EntityManager>('em');
    const trigger = await em.findOne(MarketingCampaignTrigger, {
        tenantId,
        organizationId,
        kind: 'event',
        eventId,
    });
    if (!trigger)
        return;
    const queue = createQueue(MARKETING_DISPATCH_QUEUE, 'local');
    await queue.enqueue({
        scope: { tenantId, organizationId },
        eventId,
        payload,
    });
}
