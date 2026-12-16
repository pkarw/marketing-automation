const stepHandlers = new Map();
/**
 * Registers step types, last-one-wins.
 *
 * Called at module-DI load time, following the same cross-module registration precedent the
 * platform already uses for workflow-safe commands and optimistic-lock readers.
 */
export function registerMarketingSteps(handlers, logger) {
    for (const handler of handlers) {
        if (stepHandlers.has(handler.type)) {
            logger?.warn('[internal] marketing step type re-registered', { type: handler.type });
        }
        stepHandlers.set(handler.type, handler);
    }
}
export function getMarketingStep(type) {
    return stepHandlers.get(type);
}
export function listMarketingSteps() {
    return [...stepHandlers.values()];
}
export function __resetMarketingStepsForTests() {
    stepHandlers.clear();
}
