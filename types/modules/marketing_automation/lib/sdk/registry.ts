import type { ZodType } from "zod";
import type { StepHandler, UiFieldSpec } from "../engine/registry.js";
import { registerMarketingSteps } from "../engine/registry.js";
import type { AudienceField } from "../audience/field-catalog.js";
export type CustomEmailBlockSpec = {
    type: string;
    label: string;
    version?: string;
    packageName?: string;
    render: (props: Record<string, unknown>) => string;
};
export type MarketingChannelProvider = {
    key: string;
    label: string;
    version?: string;
    packageName?: string;
    rateLimitPerSec: number;
    healthCheck: () => Promise<{
        ok: boolean;
        detail?: string;
    }>;
    send: (input: {
        to: string;
        body: string;
    }) => Promise<{
        ok: boolean;
        id?: string;
    }>;
};
export type SegmentDataSourceSpec = {
    namespace: string;
    label: string;
    version?: string;
    packageName?: string;
    fields: AudienceField[];
    supportsSqlNarrowing?: boolean;
};
export type RegisteredStep = StepHandler<never> & {
    version?: string;
    packageName?: string;
    timeoutMs?: number;
};
type RegistryState = {
    steps: Map<string, RegisteredStep>;
    blocks: Map<string, CustomEmailBlockSpec>;
    channels: Map<string, MarketingChannelProvider>;
    segments: Map<string, SegmentDataSourceSpec>;
    errors: Map<string, string[]>;
};
const STATE_KEY = Symbol.for('@piotrkarwatka/marketing-automation/sdk/registry');
function state(): RegistryState {
    const globalState = globalThis as typeof globalThis & {
        [STATE_KEY]?: RegistryState;
    };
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
function recordError(id: string, message: string): void {
    const current = state().errors.get(id) ?? [];
    current.push(message);
    state().errors.set(id, current);
}
export function wrapStepWithBoundary(handler: RegisteredStep): RegisteredStep {
    const timeoutMs = handler.timeoutMs ?? 10000;
    return {
        ...handler,
        async execute(ctx, params, deps) {
            try {
                const result = await Promise.race([
                    handler.execute(ctx, params, deps),
                    new Promise<never>((_, reject) => {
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
export function registerMarketingStep(handler: RegisteredStep): void {
    if (!handler?.type || !handler.paramsSchema || !Array.isArray(handler.uiFields)) {
        recordError(handler?.type ?? 'unknown-step', 'Step is missing type, paramsSchema or uiFields');
        return;
    }
    const wrapped = wrapStepWithBoundary(handler);
    state().steps.set(handler.type, wrapped);
    registerMarketingSteps([wrapped]);
}
export function registerEmailBlock(spec: CustomEmailBlockSpec): void {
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
export function registerChannelProvider(provider: MarketingChannelProvider): void {
    if (!provider?.key || typeof provider.healthCheck !== 'function' || typeof provider.send !== 'function') {
        recordError(provider?.key ?? 'unknown-channel', 'Channel provider must declare healthCheck() and send()');
        return;
    }
    state().channels.set(provider.key, provider);
}
export function registerSegmentSource(source: SegmentDataSourceSpec): void {
    if (!source?.namespace || !Array.isArray(source.fields)) {
        recordError(source?.namespace ?? 'unknown-segment', 'Segment source must declare a namespace and fields');
        return;
    }
    state().segments.set(source.namespace, source);
}
export function listRegisteredSteps(): RegisteredStep[] {
    return [...state().steps.values()];
}
export function listRegisteredEmailBlocks(): CustomEmailBlockSpec[] {
    return [...state().blocks.values()];
}
export function listRegisteredChannelProviders(): MarketingChannelProvider[] {
    return [...state().channels.values()];
}
export function listRegisteredSegmentSources(): SegmentDataSourceSpec[] {
    return [...state().segments.values()];
}
export function listRegisteredSegmentFields(): AudienceField[] {
    return listRegisteredSegmentSources().flatMap((source) => source.fields);
}
export function getRegisteredEmailBlock(type: string): CustomEmailBlockSpec | undefined {
    return state().blocks.get(type);
}
export function getRegistryErrors(): Record<string, string[]> {
    return Object.fromEntries(state().errors.entries());
}
export function sanitizeCustomHtml(html: string): string {
    return html
        .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
        .replace(/\son\w+="[^"]*"/gi, '')
        .replace(/\son\w+='[^']*'/gi, '')
        .replace(/javascript:/gi, '');
}
export function __resetSdkRegistryForTests(): void {
    const current = state();
    current.steps.clear();
    current.blocks.clear();
    current.channels.clear();
    current.segments.clear();
    current.errors.clear();
}
export type { UiFieldSpec, ZodType };
