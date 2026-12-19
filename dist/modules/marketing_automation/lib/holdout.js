import { MarketingHoldoutAssignment, MarketingHoldoutGroup, } from "../data/entities.js";
import { assignHoldoutBucket, HOLDOUT_SUPPRESSION_REASON, shouldSuppressForHoldout, } from "./engine/holdout.js";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export { HOLDOUT_SUPPRESSION_REASON };
export async function loadActiveHoldouts(em, scope, now, campaignId) {
    const rows = await findWithDecryption(em, MarketingHoldoutGroup, {
        ...scope,
        status: 'active',
    }, undefined, scope);
    return rows.filter((row) => {
        if (row.startsAt && row.startsAt.getTime() > now.getTime())
            return false;
        if (row.endsAt && row.endsAt.getTime() < now.getTime())
            return false;
        if (row.scope === 'campaign')
            return Boolean(campaignId && row.campaignId === campaignId);
        return true;
    });
}
export async function ensureHoldoutAssignment(em, scope, holdout, subjectId, now) {
    const existing = await findOneWithDecryption(em, MarketingHoldoutAssignment, {
        ...scope,
        holdoutGroupId: holdout.id,
        subjectId,
    }, undefined, scope);
    if (existing)
        return existing.bucket;
    const bucket = assignHoldoutBucket(scope.tenantId, holdout.id, subjectId, holdout.holdoutPercent);
    em.persist(em.create(MarketingHoldoutAssignment, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        holdoutGroupId: holdout.id,
        subjectId,
        bucket,
        assignedAt: now,
    }));
    await em.flush();
    return bucket;
}
export async function resolveHoldoutSuppression(em, scope, subjectId, now, options) {
    if (!subjectId)
        return { held: false, holdout: null, bucket: null };
    const holdouts = await loadActiveHoldouts(em, scope, now, options.campaignId);
    for (const holdout of holdouts) {
        const bucket = await ensureHoldoutAssignment(em, scope, holdout, subjectId, now);
        if (shouldSuppressForHoldout({ purpose: options.purpose ?? 'promotional', bucket })) {
            return { held: true, holdout, bucket };
        }
    }
    return { held: false, holdout: holdouts[0] ?? null, bucket: null };
}
export async function countHoldoutShare(em, scope, holdoutId) {
    const rows = await findWithDecryption(em, MarketingHoldoutAssignment, { ...scope, holdoutGroupId: holdoutId }, undefined, scope);
    return {
        treated: rows.filter((row) => row.bucket === 'treated').length,
        holdout: rows.filter((row) => row.bucket === 'holdout').length,
    };
}
