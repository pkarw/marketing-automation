/**
 * Stage and pipeline filters on a deal trigger.
 *
 * Absent filters match every deal. A set filter that the event did not carry does not match:
 * a campaign aimed at one stage must not fire for a deal whose stage we could not read.
 */
export type DealTriggerFilters = {
    pipelineId?: string | null;
    pipelineStageId?: string | null;
    pipelineStage?: string | null;
    outcome?: string | null;
};
export function readDealTriggerFilters(raw: unknown): DealTriggerFilters | null {
    if (!raw || typeof raw !== 'object')
        return null;
    const record = raw as Record<string, unknown>;
    const filters: DealTriggerFilters = {};
    if (typeof record.pipelineId === 'string' && record.pipelineId)
        filters.pipelineId = record.pipelineId;
    if (typeof record.pipelineStageId === 'string' && record.pipelineStageId)
        filters.pipelineStageId = record.pipelineStageId;
    if (typeof record.pipelineStage === 'string' && record.pipelineStage)
        filters.pipelineStage = record.pipelineStage;
    if (typeof record.outcome === 'string' && record.outcome)
        filters.outcome = record.outcome;
    return Object.keys(filters).length > 0 ? filters : null;
}
export function dealTriggerFiltersMatch(filters: DealTriggerFilters | null | undefined, trigger: Record<string, unknown>): boolean {
    if (!filters)
        return true;
    if (filters.pipelineId && trigger.pipelineId !== filters.pipelineId)
        return false;
    if (filters.pipelineStageId && trigger.pipelineStageId !== filters.pipelineStageId)
        return false;
    if (filters.pipelineStage && trigger.pipelineStage !== filters.pipelineStage)
        return false;
    if (filters.outcome && trigger.outcome !== filters.outcome && trigger.dealSignal !== filters.outcome)
        return false;
    return true;
}
