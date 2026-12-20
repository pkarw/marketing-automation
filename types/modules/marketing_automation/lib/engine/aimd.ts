export type AimdState = 'nominal' | 'throttled' | 'recovering';
export type QueuePriority = 'transactional' | 'journey' | 'broadcast';
export type AimdSnapshot = {
    state: AimdState;
    ratePercent: number;
    maxRate: number;
    currentRate: number;
    errors429: number;
    errors5xx: number;
    recoverAt: Date | null;
};
export function nextAimdState(input: {
    currentRate: number;
    maxRate: number;
    errors429: number;
    errors5xx: number;
    healthyWindows: number;
}): AimdSnapshot {
    const errors = input.errors429 + input.errors5xx;
    if (errors > 0) {
        const currentRate = Math.max(1, Math.floor(input.currentRate * 0.5));
        return {
            state: 'throttled',
            ratePercent: Math.round((currentRate / input.maxRate) * 100),
            maxRate: input.maxRate,
            currentRate,
            errors429: input.errors429,
            errors5xx: input.errors5xx,
            recoverAt: new Date(Date.now() + 4 * 60000),
        };
    }
    if (input.currentRate < input.maxRate) {
        const currentRate = Math.min(input.maxRate, input.currentRate + Math.max(1, Math.floor(input.maxRate * 0.1)));
        const recovered = currentRate >= input.maxRate;
        return {
            state: recovered ? 'nominal' : 'recovering',
            ratePercent: Math.round((currentRate / input.maxRate) * 100),
            maxRate: input.maxRate,
            currentRate,
            errors429: 0,
            errors5xx: 0,
            recoverAt: recovered ? null : new Date(Date.now() + Math.ceil(((input.maxRate - currentRate) / Math.max(1, input.maxRate * 0.1)) * 60000)),
        };
    }
    return {
        state: 'nominal',
        ratePercent: 100,
        maxRate: input.maxRate,
        currentRate: input.maxRate,
        errors429: 0,
        errors5xx: 0,
        recoverAt: null,
    };
}
export function queuePriorityRank(priority: QueuePriority): number {
    if (priority === 'transactional')
        return 1;
    if (priority === 'journey')
        return 2;
    return 3;
}
export function simulateBackpressureLoss(jobs: number, errorRate: number): {
    lost: number;
    delayed: number;
} {
    const delayed = Math.round(jobs * errorRate);
    return { lost: 0, delayed };
}
