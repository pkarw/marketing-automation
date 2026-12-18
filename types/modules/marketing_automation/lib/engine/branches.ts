import { IF_ELSE_STEP_TYPE, WAIT_FOR_EVENT_STEP_TYPE } from "./depth.js";
import { readVariants, SPLIT_STEP_TYPE, writeVariants } from "./split.js";
import type { CampaignStep } from "./types.js";
/**
 * Every nested chain a step owns.
 *
 * A split has lanes, an if/else has yes and no, a wait-for-event has matched and timeout.
 * Walkers that only knew about `readVariants` dropped everything authored inside the other two,
 * which is how a lane ends up exempt from a rule the trunk obeys.
 */
export type ChildChain = {
    key: string;
    steps: CampaignStep[];
    weight: number;
    label?: string;
};
function isStep(value: unknown): value is CampaignStep {
    return typeof value === 'object' && value !== null
        && typeof (value as {
            id?: unknown;
        }).id === 'string'
        && typeof (value as {
            type?: unknown;
        }).type === 'string';
}
function readList(value: unknown): CampaignStep[] {
    if (!Array.isArray(value))
        return [];
    return value.filter(isStep);
}
export function isForkStep(step: CampaignStep): boolean {
    return step.type === SPLIT_STEP_TYPE || step.type === IF_ELSE_STEP_TYPE || step.type === WAIT_FOR_EVENT_STEP_TYPE;
}
export function readChildChains(step: CampaignStep): ChildChain[] {
    if (step.type === SPLIT_STEP_TYPE) {
        return readVariants(step).map((variant) => ({
            key: variant.key,
            steps: variant.steps,
            weight: variant.weight,
            ...(variant.label ? { label: variant.label } : {}),
        }));
    }
    if (step.type === IF_ELSE_STEP_TYPE) {
        return [
            { key: 'no', steps: readList(step.params?.noSteps), weight: 1, label: 'marketing_automation.canvas.branch.no' },
            { key: 'yes', steps: readList(step.params?.yesSteps), weight: 1, label: 'marketing_automation.canvas.branch.yes' },
        ];
    }
    if (step.type === WAIT_FOR_EVENT_STEP_TYPE) {
        return [
            { key: 'matched', steps: readList(step.params?.matchedSteps), weight: 1, label: 'marketing_automation.canvas.branch.occurred' },
            { key: 'timeout', steps: readList(step.params?.timeoutSteps), weight: 1, label: 'marketing_automation.canvas.branch.elapsed' },
        ];
    }
    return [];
}
export function writeChildChains(step: CampaignStep, chains: ChildChain[]): CampaignStep {
    if (step.type === SPLIT_STEP_TYPE) {
        return writeVariants(step, chains.map((chain) => ({
            key: chain.key,
            weight: chain.weight,
            steps: chain.steps,
            ...(chain.label ? { label: chain.label } : {}),
        })));
    }
    if (step.type === IF_ELSE_STEP_TYPE) {
        const yes = chains.find((chain) => chain.key === 'yes')?.steps ?? readList(step.params?.yesSteps);
        const no = chains.find((chain) => chain.key === 'no')?.steps ?? readList(step.params?.noSteps);
        return { ...step, params: { ...step.params, yesSteps: yes, noSteps: no } };
    }
    if (step.type === WAIT_FOR_EVENT_STEP_TYPE) {
        const matched = chains.find((chain) => chain.key === 'matched')?.steps ?? readList(step.params?.matchedSteps);
        const timeout = chains.find((chain) => chain.key === 'timeout')?.steps ?? readList(step.params?.timeoutSteps);
        return { ...step, params: { ...step.params, matchedSteps: matched, timeoutSteps: timeout } };
    }
    return step;
}
