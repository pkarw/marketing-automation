import { registerMarketingSteps } from "../engine/registry.js";
const STATE_KEY = Symbol.for('@piotrkarwatka/marketing-automation/sdk/registry');
function state() {
    const globalState = globalThis;
    if (!globalState[STATE_KEY]) {
        globalState[STATE_KEY] = {
            steps: new Map(),
            blocks: new Map(),
            channels: new Map(),
            segments: new Map(),
            errors: new Map(),
        };
    }
    return globalState[STATE_KEY];
}
function recordError(id, message) {
    const current = state().errors.get(id) ?? [];
    current.push(message);
    state().errors.set(id, current);
}
export function wrapStepWithBoundary(handler) {
    const timeoutMs = handler.timeoutMs ?? 10000;
    return {
        ...handler,
        async execute(ctx, params, deps) {
            try {
                const result = await Promise.race([
                    handler.execute(ctx, params, deps),
                    new Promise((_, reject) => {
                        setTimeout(() => reject(new Error('timeout')), timeoutMs);
                    }),
                ]);
                return result;
            }
            catch (error) {
                return { status: 'skipped', detail: error instanceof Error ? error.message : 'extension failed' };
            }
        },
    };
}
export function registerMarketingStep(handler) {
    if (!handler?.type || !handler.paramsSchema || !Array.isArray(handler.uiFields)) {
        recordError(handler?.type ?? 'unknown-step', 'Step is missing type, paramsSchema or uiFields');
        return;
    }
    const wrapped = wrapStepWithBoundary(handler);
    state().steps.set(handler.type, wrapped);
    registerMarketingSteps([wrapped]);
}
export function registerEmailBlock(spec) {
    if (!spec?.type?.startsWith('custom:')) {
        recordError(spec?.type ?? 'unknown-block', 'Email block type must look like custom:<namespace>:<type>');
        return;
    }
    if (typeof spec.render !== 'function') {
        recordError(spec.type, 'Email block is missing render()');
        return;
    }
    state().blocks.set(spec.type, spec);
}
export function registerChannelProvider(provider) {
    if (!provider?.key || typeof provider.healthCheck !== 'function' || typeof provider.send !== 'function') {
        recordError(provider?.key ?? 'unknown-channel', 'Channel provider must declare healthCheck() and send()');
        return;
    }
    state().channels.set(provider.key, provider);
}
export function registerSegmentSource(source) {
    if (!source?.namespace || !Array.isArray(source.fields)) {
        recordError(source?.namespace ?? 'unknown-segment', 'Segment source must declare a namespace and fields');
        return;
    }
    state().segments.set(source.namespace, source);
}
export function listRegisteredSteps() {
    return [...state().steps.values()];
}
export function listRegisteredEmailBlocks() {
    return [...state().blocks.values()];
}
export function listRegisteredChannelProviders() {
    return [...state().channels.values()];
}
export function listRegisteredSegmentSources() {
    return [...state().segments.values()];
}
export function listRegisteredSegmentFields() {
    return listRegisteredSegmentSources().flatMap((source) => source.fields);
}
export function getRegisteredEmailBlock(type) {
    return state().blocks.get(type);
}
export function getRegistryErrors() {
    return Object.fromEntries(state().errors.entries());
}
export function sanitizeCustomHtml(html) {
    return html
        .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
        .replace(/\son\w+="[^"]*"/gi, '')
        .replace(/\son\w+='[^']*'/gi, '')
        .replace(/javascript:/gi, '');
}
export function __resetSdkRegistryForTests() {
    const current = state();
    current.steps.clear();
    current.blocks.clear();
    current.channels.clear();
    current.segments.clear();
    current.errors.clear();
}
