import { UniqueConstraintViolationException } from "@mikro-orm/core";
import { MarketingCustomerScoreEntry } from "../data/entities.js";
export async function loadScorePoints(em, subjectEntityId, scope) {
    const rows = await em.getConnection().execute(`select coalesce(sum(points), 0)::text as total
       from marketing_customer_score_entries
      where subject_entity_id = ? and tenant_id = ? and organization_id = ?`, [subjectEntityId, scope.tenantId, scope.organizationId]);
    const total = Number.parseInt(rows[0]?.total ?? '0', 10);
    return Number.isFinite(total) ? total : 0;
}
export async function loadRuleScoreState(em, subjectEntityId, scope) {
    const rows = await em.getConnection().execute(`select coalesce(sum(points), 0)::text as total, count(*)::text as entries
       from marketing_customer_score_entries
      where subject_entity_id = ? and tenant_id = ? and organization_id = ? and rule_sequence is not null`, [subjectEntityId, scope.tenantId, scope.organizationId]);
    const points = Number.parseInt(rows[0]?.total ?? '0', 10);
    const entries = Number.parseInt(rows[0]?.entries ?? '0', 10);
    return { points: Number.isFinite(points) ? points : 0, entries: Number.isFinite(entries) ? entries : 0 };
}
/**
 * Records points once.
 *
 * Inserted on a FORK so a rejected insert cannot sit in the caller's persist stack, and the previous
 * total is read first so the emitted event can say what the score CROSSED — which is the only way an
 * audience can express "reached 100 points" rather than "is above 100 points", and therefore the only
 * way a campaign fires once instead of on every subsequent change.
 */
export async function addScoreEntry(em, input) {
    const previousPoints = await loadScorePoints(em, input.subjectEntityId, input.scope);
    const fork = em.fork();
    const entry = fork.create(MarketingCustomerScoreEntry, {
        tenantId: input.scope.tenantId,
        organizationId: input.scope.organizationId,
        subjectEntityId: input.subjectEntityId,
        points: input.points,
        reason: input.reason ?? null,
        source: input.source,
        campaignId: input.campaignId ?? null,
        runId: input.runId ?? null,
        stepId: input.stepId ?? null,
        ruleSequence: input.ruleSequence ?? null,
        occurredAt: input.now,
    });
    try {
        fork.persist(entry);
        await fork.flush();
    }
    catch (error) {
        if (error instanceof UniqueConstraintViolationException) {
            return { applied: false, previousPoints, points: previousPoints };
        }
        throw error;
    }
    return { applied: true, previousPoints, points: previousPoints + input.points };
}
