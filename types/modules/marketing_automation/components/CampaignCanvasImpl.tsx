'use client';
import * as React from "react";
import { Background, MiniMap, ReactFlow, ReactFlowProvider, useEdgesState, useNodesState, useReactFlow, } from "@xyflow/react";
import type { Edge, Node, NodeChange } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useTheme } from "@open-mercato/ui/theme";
import { campaignNodeTypes } from "./nodes.js";
import { campaignEdgeTypes } from "./edges.js";
import { CanvasControlsBar } from "./canvas/CanvasControlsBar.js";
import { tourAnchorProps } from "@open-mercato/shared/lib/guided-tours/anchor";
export type CampaignCanvasProps = {
    nodes: Node[];
    edges: Edge[];
    selectedNodeId: string | null;
    onSelectNode: (nodeId: string | null) => void;
    onPositionsChange: (positions: Record<string, {
        x: number;
        y: number;
    }>) => void;
    /** When the inspector drawer is open the canvas keeps a margin so the right branch stays visible. */
    inspectorOpen?: boolean;
    height?: string;
};
function Canvas({ nodes: incomingNodes, edges: incomingEdges, selectedNodeId, onSelectNode, onPositionsChange, inspectorOpen = false, height = 'calc(100vh - 8rem)', }: CampaignCanvasProps) {
    const [nodes, setNodes, onNodesChange] = useNodesState(incomingNodes);
    const [edges, setEdges] = useEdgesState(incomingEdges);
    const { fitView, setCenter, getNode } = useReactFlow();
    const userMoved = React.useRef(false);
    React.useEffect(() => { setNodes(incomingNodes); }, [incomingNodes, setNodes]);
    React.useEffect(() => { setEdges(incomingEdges); }, [incomingEdges, setEdges]);
    const latestNodes = React.useRef(nodes);
    React.useEffect(() => { latestNodes.current = nodes; }, [nodes]);
    const handleNodesChange = React.useCallback((changes: NodeChange[]) => {
        onNodesChange(changes);
        const settled = changes.some((change) => change.type === 'position' && change.dragging === false);
        if (!settled)
            return;
        userMoved.current = true;
        const moved = new Map(latestNodes.current.map((node) => [node.id, node.position]));
        for (const change of changes) {
            if (change.type === 'position' && change.position)
                moved.set(change.id, change.position);
        }
        onPositionsChange(Object.fromEntries([...moved].map(([id, position]) => [id, { x: position.x, y: position.y }])));
    }, [onNodesChange, onPositionsChange]);
    React.useEffect(() => {
        const frame = window.requestAnimationFrame(() => {
            if (!userMoved.current) {
                void fitView({ padding: 0.2, duration: 250, maxZoom: 1, minZoom: 0.8 });
                return;
            }
            if (!selectedNodeId)
                return;
            const node = getNode(selectedNodeId);
            if (!node)
                return;
            void setCenter(node.position.x + (node.measured?.width ?? 300) / 2, node.position.y + 48, {
                duration: 250,
                zoom: 1,
            });
        });
        return () => window.cancelAnimationFrame(frame);
    }, [inspectorOpen, selectedNodeId, fitView, setCenter, getNode, incomingNodes]);
    const { resolvedTheme } = useTheme();
    const [minimap, setMinimap] = React.useState(false);
    const nodesWithSelection = React.useMemo(() => nodes.map((node) => ({ ...node, selected: node.id === selectedNodeId })), [nodes, selectedNodeId]);
    return (<div style={{ height, paddingRight: inspectorOpen ? 444 : 0, transition: 'padding-right 200ms' }} className="rounded-md border border-border bg-background" {...tourAnchorProps('marketing_automation.journey.trigger-node')}>
      <ReactFlow nodes={nodesWithSelection} edges={edges} nodeTypes={campaignNodeTypes as never} edgeTypes={campaignEdgeTypes as never} onNodesChange={handleNodesChange} onNodeClick={(_event, node) => onSelectNode(node.id)} onPaneClick={() => onSelectNode(null)} nodesConnectable={false} edgesFocusable={false} deleteKeyCode={null} fitView fitViewOptions={{ padding: 0.2, maxZoom: 1, minZoom: 0.8 }} minZoom={0.5} colorMode={resolvedTheme} proOptions={{ hideAttribution: true }} defaultEdgeOptions={{ type: 'smoothstep' }}>
        <Background gap={16}/>
        {minimap ? <MiniMap pannable zoomable className="!bg-card"/> : null}
        <CanvasControlsBar minimap={minimap} onToggleMinimap={() => setMinimap((open) => !open)}/>
      </ReactFlow>
    </div>);
}
export default function CampaignCanvasImpl(props: CampaignCanvasProps) {
    return (<ReactFlowProvider>
      <Canvas {...props}/>
    </ReactFlowProvider>);
}
