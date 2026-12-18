import { MAX_LANE_DEPTH } from "../engine/depth.js";
import { isForkStep, readChildChains } from "../engine/branches.js";
/** Deep enough for any authored journey; the save rules bound nesting well below this. */
const MAX_DEPTH = MAX_LANE_DEPTH;
/**
 * The journey in order, with each step's own predecessor.
 *
 * Pure and exported because this walk — not the counting — is where the decisions are, and they are the kind a
 * later edit silently breaks: descending into lanes at all, and choosing the split as the predecessor on both
 * sides of it.
 */
export function describeJourney(steps, variantKey = null, previousStepId = null, depth = 0) {
    if (depth > MAX_DEPTH)
        return [];
    const positions = [];
    let previous = previousStepId;
    for (const step of steps) {
        positions.push({ stepId: step.id, type: step.type, variantKey, previousStepId: previous });
        if (isForkStep(step)) {
            for (const chain of readChildChains(step)) {
                positions.push(...describeJourney(chain.steps, chain.key, step.id, depth + 1));
            }
            // Everything after the split measures against the split: the lane somebody walked is path-dependent, and
            // the split is the last point all of them shared.
            previous = step.id;
            continue;
        }
        previous = step.id;
    }
    return positions;
}
function ratio(numerator, denominator) {
    if (denominator <= 0)
        return null;
    return Math.round((numerator / denominator) * 10000) / 10000;
}
/**
 * Joins the authored order to the recorded counts.
 *
 * A step with no counts is reported as zero rather than omitted: "nobody has reached step four yet" is the
 * answer somebody is looking for, and a missing row would read as a step that does not exist.
 */
export function buildStepFunnel(positions, counts) {
    const peopleAt = (stepId) => (stepId === null ? 0 : counts.get(stepId)?.people ?? 0);
    const first = positions[0];
    const firstPeople = first ? peopleAt(first.stepId) : 0;
    return positions.map((position) => {
        const row = counts.get(position.stepId);
        const people = row?.people ?? 0;
        return {
            stepId: position.stepId,
            type: position.type,
            variantKey: position.variantKey,
            previousStepId: position.previousStepId,
            people,
            done: row?.done ?? 0,
            skipped: row?.skipped ?? 0,
            failed: row?.failed ?? 0,
            reachedFromPrevious: position.previousStepId === null ? null : ratio(people, peopleAt(position.previousStepId)),
            shareOfFirst: firstPeople > 0 ? ratio(people, firstPeople) : null,
        };
    });
}
/**
 * One statement over the step logs.
 *
 * `jsonb_array_elements` rather than a new table: the log is already written on every transition, and a second
 * per-step table would be a second source of truth for the same fact — with the added failure mode of being
 * written by a different code path than the one that advances the run.
 */
const STEP_COUNTS_SQL = `
  select
      entry->>'stepId' as step_id,
      count(distinct r.id)::int as people,
      count(distinct case when entry->>'status' = 'done' then r.id end)::int as done,
      count(distinct case when entry->>'status' = 'skipped' then r.id end)::int as skipped,
      count(distinct case when entry->>'status' = 'failed' then r.id end)::int as failed
    from marketing_campaign_runs r
    cross join lateral jsonb_array_elements(r.step_log) as entry
   where r.campaign_id = ? and r.tenant_id = ? and r.organization_id = ?
     and entry->>'stepId' is not null
   group by 1
`;
/**
 * How many people reached each SPLIT, which the step log cannot answer.
 *
 * `flattenSteps` replaces a split with the chosen lane's steps and never pushes the split itself, so the
 * executor never plans it and no `stepLog` entry ever carries its id. Everything above is derived from that
 * log, so every split counted zero — and because the split is the `previousStepId` of both its lanes and of
 * whatever follows them, `ratio(x, 0)` made the conversion into each lane null. A campaign that STARTED with
 * a split had a null share for its whole journey.
 *
 * The reach was recorded all along, on the run rather than in the log: `variant_choices` is written at
 * enrolment with one entry per split the subject passed. A run holding a key for this split is a person who
 * reached it, which is exactly what the column means.
 */
const SPLIT_REACH_SQL = `
  select key as step_id, count(distinct r.id)::int as people
    from marketing_campaign_runs r
    cross join lateral jsonb_object_keys(r.variant_choices) as key
   where r.campaign_id = ? and r.tenant_id = ? and r.organization_id = ?
     and r.variant_choices is not null
   group by 1
`;
export async function loadStepFunnel(em, campaignId, scope, steps) {
    const positions = describeJourney(steps);
    if (positions.length === 0)
        return [];
    const params = [campaignId, scope.tenantId, scope.organizationId];
    const [rows, splitRows] = await Promise.all([
        em.getConnection().execute(STEP_COUNTS_SQL, params),
        em.getConnection().execute(SPLIT_REACH_SQL, params),
    ]);
    const counts = new Map(rows.map((row) => [row.step_id, row]));
    for (const row of splitRows) {
        // Only where the log has nothing. A split cannot appear in both, but if it ever did the log — written by
        // the executor as it ran — is the one that describes what happened rather than what was decided.
        if (counts.has(row.step_id))
            continue;
        counts.set(row.step_id, { step_id: row.step_id, people: row.people, done: row.people, skipped: 0, failed: 0 });
    }
    return buildStepFunnel(positions, counts);
}
