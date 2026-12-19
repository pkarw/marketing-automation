export function readDealTriggerFilters(raw) {
    if (!raw || typeof raw !== 'object')
        return null;
    const record = raw;
    const filters = {};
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
export function dealTriggerFiltersMatch(filters, trigger) {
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
