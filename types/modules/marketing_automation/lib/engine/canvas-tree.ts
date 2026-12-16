import { readVariants } from "./split.js";
import type { CampaignStep, SplitVariant, TriggerSpec } from "./types.js";
export type CanvasNodeKind = 'trigger' | 'audience' | 'step' | 'split' | 'lane';
export type CanvasGraphNode = {
    id: string;
    kind: CanvasNodeKind;
    label: string;
    stepType?: string;
    stepId?: string;
    laneKey?: string;
    x: number;
    y: number;
    data?: Record<string, unknown>;
};
export type CanvasGraphEdge = {
    id: string;
    source: string;
    target: string;
    label?: string;
};
export type DerivedCanvasGraph = {
    nodes: CanvasGraphNode[];
    edges: CanvasGraphEdge[];
};
const NODE_Y_GAP = 110;
const LANE_X_GAP = 260;
function mapStepList(steps: CampaignStep[], transform: (list: CampaignStep[]) => CampaignStep[] | null): {
    steps: CampaignStep[];
    changed: boolean;
} {
    const direct = transform(steps);
    if (direct)
        return { steps: direct, changed: true };
    let changed = false;
    const next = steps.map((step) => {
        if (step.type !== 'split' || !Array.isArray(step.params.variants))
            return step;
        const variants = (step.params.variants as SplitVariant[]).map((variant) => {
            if (changed)
                return variant;
            const nested = mapStepList(variant.steps ?? [], transform);
            if (!nested.changed)
                return variant;
            changed = true;
            return { ...variant, steps: nested.steps };
        });
        return changed ? { ...step, params: { ...step.params, variants } } : step;
    });
    return { steps: next, changed };
}
export function updateStepInTree(steps: CampaignStep[], stepId: string, updater: (step: CampaignStep) => CampaignStep): CampaignStep[] {
    return mapStepList(steps, (list) => {
        const idx = list.findIndex((item) => item.id === stepId);
        if (idx === -1)
            return null;
        const copy = [...list];
        copy[idx] = updater(copy[idx]);
        return copy;
    }).steps;
}
export function removeStepFromTree(steps: CampaignStep[], stepId: string): CampaignStep[] {
    return mapStepList(steps, (list) => {
        const idx = list.findIndex((item) => item.id === stepId);
        if (idx === -1)
            return null;
        return list.filter((item) => item.id !== stepId);
    }).steps;
}
export function moveStepInTree(steps: CampaignStep[], stepId: string, direction: 'up' | 'down'): CampaignStep[] {
    return mapStepList(steps, (list) => {
        const idx = list.findIndex((item) => item.id === stepId);
        if (idx === -1)
            return null;
        const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= list.length)
            return list;
        const copy = [...list];
        const [item] = copy.splice(idx, 1);
        copy.splice(targetIdx, 0, item);
        return copy;
    }).steps;
}
export function addStepToVariant(steps: CampaignStep[], splitStepId: string, variantKey: string, newStep: CampaignStep): CampaignStep[] {
    return updateStepInTree(steps, splitStepId, (step) => {
        if (step.type !== 'split' || !Array.isArray(step.params.variants))
            return step;
        const variants = (step.params.variants as SplitVariant[]).map((variant) => variant.key === variantKey ? { ...variant, steps: [...(variant.steps ?? []), newStep] } : variant);
        return { ...step, params: { ...step.params, variants } };
    });
}
export function findStepInTree(steps: CampaignStep[], stepId: string): CampaignStep | null {
    for (const step of steps) {
        if (step.id === stepId)
            return step;
        if (step.type === 'split' && Array.isArray(step.params.variants)) {
            for (const variant of step.params.variants as SplitVariant[]) {
                const found = findStepInTree(variant.steps ?? [], stepId);
                if (found)
                    return found;
            }
        }
    }
    return null;
}
/**
 * Derives visual spine + split detour nodes and edges deterministically from
 * triggers, audience, and steps. Edges are always derived — never persisted.
 */
export function deriveCanvasGraph(input: {
    triggers: TriggerSpec[];
    hasAudience: boolean;
    steps: CampaignStep[];
    layout?: Record<string, {
        x: number;
        y: number;
    }>;
}): DerivedCanvasGraph {
    const nodes: CanvasGraphNode[] = [];
    const edges: CanvasGraphEdge[] = [];
    const layout = input.layout ?? {};
    let y = 20;
    const triggerNodeIds: string[] = [];
    if (input.triggers.length === 0) {
        const id = 'trigger-empty';
        nodes.push({
            id,
            kind: 'trigger',
            label: 'Add trigger',
            x: layout[id]?.x ?? 200,
            y: layout[id]?.y ?? y,
        });
        triggerNodeIds.push(id);
    }
    else {
        input.triggers.forEach((trigger, index) => {
            const id = trigger.kind === 'event'
                ? `trigger:event:${trigger.eventId}`
                : `trigger:schedule:${trigger.sweepSource}:${trigger.scheduleValue}`;
            const x = layout[id]?.x ?? 200 + index * 240;
            nodes.push({
                id,
                kind: 'trigger',
                label: trigger.kind === 'event' ? trigger.eventId : `${trigger.sweepSource} (${trigger.scheduleValue})`,
                x,
                y: layout[id]?.y ?? y,
                data: { trigger },
            });
            triggerNodeIds.push(id);
        });
    }
    y += NODE_Y_GAP;
    const audienceId = 'audience';
    nodes.push({
        id: audienceId,
        kind: 'audience',
        label: input.hasAudience ? 'Audience filter' : 'Everyone',
        x: layout[audienceId]?.x ?? 200,
        y: layout[audienceId]?.y ?? y,
    });
    for (const tid of triggerNodeIds) {
        edges.push({ id: `e:${tid}->${audienceId}`, source: tid, target: audienceId });
    }
    let tailIds: string[] = [audienceId];
    function renderChain(chain: CampaignStep[], baseX: number, startY: number, incoming: string[]): {
        tails: string[];
        bottomY: number;
    } {
        let curY = startY;
        let prevIds = incoming;
        for (const step of chain) {
            curY += NODE_Y_GAP;
            const pos = layout[step.id] ?? { x: baseX, y: curY };
            nodes.push({
                id: step.id,
                kind: step.type === 'split' ? 'split' : 'step',
                label: step.label || step.type,
                stepType: step.type,
                stepId: step.id,
                x: pos.x,
                y: pos.y,
                data: { step },
            });
            for (const source of prevIds) {
                edges.push({ id: `e:${source}->${step.id}`, source, target: step.id });
            }
            if (step.type === 'split') {
                const variants = readVariants(step);
                if (variants.length === 0) {
                    prevIds = [step.id];
                    continue;
                }
                const laneTails: string[] = [];
                let maxLaneY = curY;
                variants.forEach((variant, laneIdx) => {
                    const laneX = baseX + laneIdx * LANE_X_GAP;
                    if (variant.steps.length === 0) {
                        // Empty lane exits at the split node itself so nothing downstream is stranded.
                        laneTails.push(step.id);
                    }
                    else {
                        const sub = renderChain(variant.steps, laneX, curY, [step.id]);
                        // Tag first edge with lane label
                        const firstEdge = edges.find((edge) => edge.source === step.id && edge.target === variant.steps[0].id);
                        if (firstEdge)
                            firstEdge.label = `${variant.label || variant.key} (${variant.weight})`;
                        laneTails.push(...sub.tails);
                        if (sub.bottomY > maxLaneY)
                            maxLaneY = sub.bottomY;
                    }
                });
                curY = maxLaneY;
                prevIds = Array.from(new Set(laneTails));
            }
            else {
                prevIds = [step.id];
            }
        }
        return { tails: prevIds, bottomY: curY };
    }
    const rendered = renderChain(input.steps, 200, y, tailIds);
    tailIds = rendered.tails;
    return { nodes, edges };
}
