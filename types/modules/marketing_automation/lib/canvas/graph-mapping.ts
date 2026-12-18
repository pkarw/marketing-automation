import dagre from "@dagrejs/dagre";
import { MAX_LANE_DEPTH } from "../engine/depth.js";
import { isForkStep, readChildChains } from "../engine/branches.js";
import type { SplitVariant } from "../engine/split.js";
import type { CampaignCanvasLayout, CampaignDefinition, CampaignStep } from "../engine/types.js";
import type { CampaignTriggerInput } from "../../data/validators.js";
/**
 * The canvas is a RENDERING of the authored step tree, not a free graph.
 *
 * A campaign executes as: any one of its triggers starts a run, the audience decides whether
 * the run proceeds, then the steps run in order. The only branch is an A/B split, and which lane
 * a subject takes is decided by the engine, not by an edge somebody drew. Edges are therefore
 * derived from the data on every render and never persisted, and order lives in the definition's
 * arrays.
 *
 * Layout is vertical (`rankdir: TB`) via dagre, so lanes sit side by side and rejoin through a
 * merge node instead of diagonal edges that cross. Saved positions apply only when they were
 * produced for this layout (`canvas.layout === 'dagre'`). Older column coordinates are ignored.
 */
export const AUDIENCE_NODE_ID = 'audience';
export const TRIGGER_ENTRY_NODE_ID = 'trigger-entry';
/** Which lane a node belongs to, or `null` for the top-level chain. */
export type GraphLane = {
    splitId: string;
    laneKey: string;
} | null;
/** Where the `+` on an edge inserts the next step. */
export type InsertTarget = {
    lane: GraphLane;
    /** `null` inserts at the start of that chain. */
    afterStepId: string | null;
};
/** A lane with the share of subjects it will receive, which is what an author actually reads. */
export type SplitVariantShare = {
    key: string;
    weight: number;
    share: number;
    stepCount: number;
    label?: string;
};
export type CampaignGraphNode = {
    id: string;
    type: 'triggerEntry';
    position: {
        x: number;
        y: number;
    };
    data: {
        triggers: CampaignTriggerInput[];
    };
} | {
    id: string;
    type: 'audience';
    position: {
        x: number;
        y: number;
    };
    data: {
        audience: CampaignDefinition['audience'];
        isEveryone: boolean;
    };
} | {
    id: string;
    type: 'step';
    position: {
        x: number;
        y: number;
    };
    data: {
        step: CampaignStep;
        index: number;
        lane: GraphLane;
    };
} | {
    id: string;
    type: 'split';
    position: {
        x: number;
        y: number;
    };
    data: {
        step: CampaignStep;
        index: number;
        lane: GraphLane;
        variants: SplitVariantShare[];
    };
} | {
    id: string;
    type: 'merge';
    position: {
        x: number;
        y: number;
    };
    data: {
        splitId: string;
    };
} | {
    id: string;
    type: 'slot';
    position: {
        x: number;
        y: number;
    };
    data: {
        lane: GraphLane;
        variantKey?: string;
    };
};
export type CampaignGraphEdge = {
    id: string;
    source: string;
    target: string;
    data: {
        /** Absent on the trigger→audience edge, which is not a place a step can go. */
        insert?: InsertTarget;
        variantKey?: string;
        variantLabel?: string;
        variantShare?: number;
    };
};
const NODE_SIZE: Record<CampaignGraphNode['type'], {
    width: number;
    height: number;
}> = {
    triggerEntry: { width: 320, height: 96 },
    audience: { width: 320, height: 96 },
    step: { width: 300, height: 112 },
    split: { width: 300, height: 112 },
    merge: { width: 24, height: 24 },
    slot: { width: 300, height: 56 },
};
/**
 * A node id derived from the trigger's own content.
 *
 * Still the identity of a trigger inside the single entry card. Editing a trigger's event resets
 * which chip it is, which is correct — it is a different trigger.
 */
export function triggerNodeId(trigger: CampaignTriggerInput): string {
    return trigger.kind === 'event'
        ? `trigger:event:${trigger.eventId}`
        : `trigger:schedule:${trigger.sweepSource ?? 'customers'}:${trigger.scheduleValue}`;
}
export function mergeNodeId(splitId: string): string {
    return `merge:${splitId}`;
}
export function slotNodeId(lane: GraphLane): string {
    return lane ? `slot:${lane.splitId}:${lane.laneKey}` : 'slot:trunk';
}
function variantShares(variants: SplitVariant[]): SplitVariantShare[] {
    const total = variants.reduce((sum, variant) => sum + variant.weight, 0);
    return variants.map((variant) => ({
        key: variant.key,
        weight: variant.weight,
        share: total > 0 ? variant.weight / total : 0,
        stepCount: variant.steps.length,
        ...(variant.label ? { label: variant.label } : {}),
    }));
}
type BuildState = {
    nodes: CampaignGraphNode[];
    edges: CampaignGraphEdge[];
};
function connect(state: BuildState, source: string, target: string, data: CampaignGraphEdge['data'] = {}): void {
    state.edges.push({ id: `edge:${source}->${target}`, source, target, data });
}
/**
 * Lays one chain out as a spine and returns the node the next step attaches to.
 *
 * A split forks into one column of nodes per lane. Each lane ends at the shared merge, including
 * an empty lane, which ends at a slot so the author has somewhere to add the first step. The trunk
 * continues from the merge, which is what stops the diagonal crossings.
 */
function appendChain(state: BuildState, steps: CampaignStep[], incoming: string, lane: GraphLane, incomingInsert: InsertTarget, depth: number, 
/** Merged onto the edge that enters this chain, so a lane's first edge can carry its name. */
entryEdge?: Pick<CampaignGraphEdge['data'], 'variantKey' | 'variantLabel' | 'variantShare'>): {
    exit: string;
    exitInsert: InsertTarget;
} {
    if (depth > MAX_LANE_DEPTH)
        return { exit: incoming, exitInsert: incomingInsert };
    let current = incoming;
    let insert = incomingInsert;
    let pendingEntry = entryEdge;
    steps.forEach((step, index) => {
        const entry = pendingEntry;
        pendingEntry = undefined;
        if (!isForkStep(step)) {
            state.nodes.push({ id: step.id, type: 'step', position: { x: 0, y: 0 }, data: { step, index, lane } });
            connect(state, current, step.id, { insert, ...entry });
            current = step.id;
            insert = { lane, afterStepId: step.id };
            return;
        }
        const variants = readChildChains(step).map((chain) => ({
            key: chain.key,
            weight: chain.weight,
            steps: chain.steps,
            ...(chain.label ? { label: chain.label } : {}),
        }));
        state.nodes.push({
            id: step.id,
            type: 'split',
            position: { x: 0, y: 0 },
            data: { step, index, lane, variants: variantShares(variants) },
        });
        connect(state, current, step.id, { insert, ...entry });
        const mergeId = mergeNodeId(step.id);
        state.nodes.push({ id: mergeId, type: 'merge', position: { x: 0, y: 0 }, data: { splitId: step.id } });
        if (variants.length === 0) {
            connect(state, step.id, mergeId, { insert: { lane, afterStepId: step.id } });
        }
        variants.forEach((variant) => {
            const laneRef: GraphLane = { splitId: step.id, laneKey: variant.key };
            const share = variantShares(variants).find((item) => item.key === variant.key);
            const edgeData = {
                variantKey: variant.key,
                variantLabel: variant.label,
                variantShare: share?.share ?? 0,
            };
            if (variant.steps.length === 0) {
                const slotId = slotNodeId(laneRef);
                state.nodes.push({ id: slotId, type: 'slot', position: { x: 0, y: 0 }, data: { lane: laneRef, variantKey: variant.key } });
                connect(state, step.id, slotId, { ...edgeData, insert: { lane: laneRef, afterStepId: null } });
                connect(state, slotId, mergeId, { insert: { lane: laneRef, afterStepId: null } });
                return;
            }
            const result = appendChain(state, variant.steps, step.id, laneRef, { lane: laneRef, afterStepId: null }, depth + 1, edgeData);
            connect(state, result.exit, mergeId, { insert: result.exitInsert });
        });
        current = mergeId;
        // The next trunk step is inserted after the split, in the trunk — not inside a lane.
        insert = { lane, afterStepId: step.id };
    });
    return { exit: current, exitInsert: insert };
}
function layoutWithDagre(nodes: CampaignGraphNode[], edges: CampaignGraphEdge[]): void {
    const graph = new dagre.graphlib.Graph();
    graph.setDefaultEdgeLabel(() => ({}));
    // Wide enough that the labels on the two edges leaving a split — which sit halfway between the
    // split and each lane — do not land on top of each other. A 300px card plus this gap puts those
    // midpoints further apart than a truncated label is wide.
    graph.setGraph({ rankdir: 'TB', nodesep: 220, ranksep: 72, align: 'UL', marginx: 16, marginy: 16 });
    for (const node of nodes) {
        const size = NODE_SIZE[node.type];
        graph.setNode(node.id, { width: size.width, height: size.height });
    }
    for (const edge of edges)
        graph.setEdge(edge.source, edge.target);
    dagre.layout(graph);
    for (const node of nodes) {
        const laid = graph.node(node.id);
        const size = NODE_SIZE[node.type];
        if (!laid)
            continue;
        node.position = { x: Math.round(laid.x - size.width / 2), y: Math.round(laid.y - size.height / 2) };
    }
}
function applySavedPositions(nodes: CampaignGraphNode[], canvas: CampaignCanvasLayout | undefined): void {
    if (canvas?.layout !== 'dagre' || !canvas.nodePositions)
        return;
    for (const node of nodes) {
        const saved = canvas.nodePositions[node.id];
        if (saved)
            node.position = { x: saved.x, y: saved.y };
    }
}
export type GraphOptions = {
    /** Winning lane keys, keyed by split step id, so an edge can carry the trophy. The page adds it. */
    winners?: Record<string, string>;
};
export function definitionToGraph(definition: CampaignDefinition, triggers: CampaignTriggerInput[]): {
    nodes: CampaignGraphNode[];
    edges: CampaignGraphEdge[];
} {
    const state: BuildState = { nodes: [], edges: [] };
    state.nodes.push({
        id: TRIGGER_ENTRY_NODE_ID,
        type: 'triggerEntry',
        position: { x: 0, y: 0 },
        data: { triggers },
    });
    state.nodes.push({
        id: AUDIENCE_NODE_ID,
        type: 'audience',
        position: { x: 0, y: 0 },
        data: { audience: definition.audience, isEveryone: !definition.audience },
    });
    connect(state, TRIGGER_ENTRY_NODE_ID, AUDIENCE_NODE_ID);
    const chain = appendChain(state, definition.steps, AUDIENCE_NODE_ID, null, { lane: null, afterStepId: null }, 0);
    // A terminal slot, so the last edge has a `+` even when the spine already ends on a real step.
    // A merge or an empty graph both need it: the merge is not a step, and an empty graph has nowhere
    // else to add the first one.
    const terminalId = slotNodeId(null);
    const terminalTaken = state.nodes.some((node) => node.id === terminalId);
    if (!terminalTaken) {
        state.nodes.push({ id: terminalId, type: 'slot', position: { x: 0, y: 0 }, data: { lane: null } });
        connect(state, chain.exit, terminalId, { insert: chain.exitInsert });
    }
    layoutWithDagre(state.nodes, state.edges);
    applySavedPositions(state.nodes, definition.canvas);
    return { nodes: state.nodes, edges: state.edges };
}
/**
 * Collects layout back off the graph.
 *
 * Only positions and the viewport — never order, never structure. The `dagre` flag is what lets
 * the next render trust these coordinates.
 */
export function readCanvasFromGraph(nodes: Pick<CampaignGraphNode, 'id' | 'position'>[], viewport?: CampaignCanvasLayout['viewport']): CampaignCanvasLayout {
    const nodePositions: Record<string, {
        x: number;
        y: number;
    }> = {};
    for (const node of nodes)
        nodePositions[node.id] = { x: node.position.x, y: node.position.y };
    return viewport ? { viewport, nodePositions, layout: 'dagre' } : { nodePositions, layout: 'dagre' };
}
/** Re-runs the vertical layout, discarding manual positions but keeping the viewport. */
export function autoArrange(definition: CampaignDefinition, triggers: CampaignTriggerInput[]): CampaignCanvasLayout {
    const withoutPositions: CampaignDefinition = {
        ...definition,
        canvas: definition.canvas?.viewport ? { viewport: definition.canvas.viewport } : undefined,
    };
    const { nodes } = definitionToGraph(withoutPositions, triggers);
    return readCanvasFromGraph(nodes, definition.canvas?.viewport);
}
