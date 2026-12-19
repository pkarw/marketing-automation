import { CustomerEntity } from "@open-mercato/core/modules/customers/data/entities";
import { MarketingConsent } from "../../data/entities.js";
import { describeNarrowing, planNarrowing } from "../engine/narrowing.js";
import { createSqlCandidateSource, resolveCandidates } from "./set-resolver.js";
import { loadConsentPolicy } from "../consent-policy.js";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
/**
 * How many customers an audience would reach, without needing a saved campaign.
 *
 * Shared by the campaign estimate and the segments/score-rules counter. A narrowing is a superset,
 * so the count is exact only when the whole expression could be pushed down.
 */
const VERIFY_LIMIT = 20000;
const VERIFY_CHUNK = 500;
async function countPeople(em, scope) {
    return em.count(CustomerEntity, { ...scope, kind: 'person', deletedAt: null });
}
async function countEmailConsent(em, scope, ids) {
    if (ids && ids.length === 0)
        return 0;
    if (!ids) {
        return em.count(MarketingConsent, { ...scope, channel: 'email' });
    }
    let recorded = 0;
    for (let offset = 0; offset < ids.length; offset += VERIFY_CHUNK) {
        const chunk = ids.slice(offset, offset + VERIFY_CHUNK);
        recorded += await em.count(MarketingConsent, {
            ...scope,
            channel: 'email',
            subjectEntityId: { $in: chunk },
        });
    }
    return recorded;
}
export async function estimateAudience(em, container, scope, audience, now) {
    const plan = planNarrowing(audience);
    const candidates = await resolveCandidates(plan.narrowing, createSqlCandidateSource(em, scope, now));
    const livePerson = { ...scope, kind: 'person', deletedAt: null };
    const policy = await loadConsentPolicy(container, em, scope);
    const total = await countPeople(em, scope);
    const finish = async (count, qualifier, candidateCount, queries, liveIds) => {
        let unrecorded;
        let sampleIds = [];
        if (liveIds && liveIds.length <= VERIFY_LIMIT) {
            const recorded = await countEmailConsent(em, scope, liveIds);
            unrecorded = { count: Math.max(0, liveIds.length - recorded), qualifier: 'exact' };
            sampleIds = liveIds.slice(0, 5);
        }
        else if (!liveIds) {
            const recorded = await countEmailConsent(em, scope);
            unrecorded = {
                count: Math.max(0, total - recorded),
                qualifier: plan.complete ? 'exact' : 'atMost',
            };
            if (plan.complete && total > 0) {
                const rows = await findWithDecryption(em, CustomerEntity, { ...scope, kind: 'person', deletedAt: null }, { fields: ['id'], limit: 5, orderBy: { id: 'ASC' } }, scope);
                sampleIds = rows.map((row) => row.id);
            }
        }
        else {
            unrecorded = { count: liveIds.length, qualifier: 'atMost' };
        }
        return {
            count,
            qualifier,
            narrowing: describeNarrowing(plan),
            candidates: candidateCount,
            queries,
            total,
            unrecordedEmailConsent: unrecorded,
            unrecordedConsentAllowsSending: policy.unrecordedConsentAllowsSending,
            sampleIds,
        };
    };
    if (!candidates.ids) {
        return finish(total, plan.complete ? 'exact' : 'atMost', null, candidates.queries, null);
    }
    if (candidates.ids.length > VERIFY_LIMIT) {
        return finish(candidates.ids.length, 'atMost', candidates.ids.length, candidates.queries, candidates.ids);
    }
    const liveIds = [];
    let queries = candidates.queries;
    for (let offset = 0; offset < candidates.ids.length; offset += VERIFY_CHUNK) {
        const chunk = candidates.ids.slice(offset, offset + VERIFY_CHUNK);
        const rows = await findWithDecryption(em, CustomerEntity, { id: { $in: chunk }, ...livePerson }, { fields: ['id'] }, scope);
        liveIds.push(...rows.map((row) => row.id));
        queries += 1;
    }
    return finish(liveIds.length, plan.complete ? 'exact' : 'atMost', candidates.ids.length, queries, liveIds);
}
