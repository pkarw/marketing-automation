import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingConsentEvent } from "../data/entities.js";
export async function recordSnoozeAudit(em: EntityManager, scope: {
    tenantId: string;
    organizationId: string;
}, subjectEntityId: string, active: boolean, now: Date): Promise<void> {
    const reason = active ? 'snooze_30d' : 'snooze_cancelled';
    for (const channel of ['email', 'sms'] as const) {
        em.persist(em.create(MarketingConsentEvent, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            subjectEntityId,
            channel,
            state: 'subscribed',
            reason,
            source: 'customer',
            occurredAt: now,
        }));
    }
    await em.flush();
}
