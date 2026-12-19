import { MarketingPredictiveDailySnapshot } from "../data/entities.js";
import { loadCohortRetention } from "./analytics/cohort-read.js";
import { loadPredictiveSummary } from "./analytics/predictive-read.js";
import { loadOrgHourlyEngagement } from "./analytics/sto.js";
export async function takePredictiveDailySnapshot(em, scope, now) {
    const day = now.toISOString().slice(0, 10);
    const existing = await em.findOne(MarketingPredictiveDailySnapshot, { ...scope, day });
    const [cohorts, predictive, sto] = await Promise.all([
        loadCohortRetention(em, scope, { now }),
        loadPredictiveSummary(em, scope, now),
        loadOrgHourlyEngagement(em, scope, 'UTC'),
    ]);
    const payload = { cohorts, predictive, sto };
    if (existing) {
        existing.payload = payload;
        existing.computedAt = now;
    }
    else {
        em.persist(em.create(MarketingPredictiveDailySnapshot, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            day,
            payload,
            computedAt: now,
        }));
    }
    await em.flush();
}
