import { MarketingConsentEvent } from "../data/entities.js";
export async function recordSnoozeAudit(em, scope, subjectEntityId, active, now) {
    const reason = active ? 'snooze_30d' : 'snooze_cancelled';
    for (const channel of ['email', 'sms']) {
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
