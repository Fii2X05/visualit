import { forwardRef, useEffect, useImperativeHandle, useMemo, type Ref } from "react";
import {
  Background,
  BackgroundVariant,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import AuditNode, { type AuditFlowNode, type AuditNodeData } from "./AuditNode";
import LaneNode, { type LaneFlowNode } from "./LaneNode";
import StatusBadge from "./StatusBadge";
import { STATUS_META } from "../data";
import { NODE_H, NODE_W, type LayoutResult } from "../lib/layout";
import { layerStats } from "../lib/stats";
import type { GraphEdge, GraphNode, Status } from "../lib/types";

const BRAND = "#4f46e5";
const CALL = "#9aa3b5";
const DB = "#9333ea";
const MUTED_EDGE = "#cbd5e1";

const nodeTypes = { audit: AuditNode, lane: LaneNode };

export interface Focus {
  id: string;
  nonce: number;
}

/** Camera controls exposed to the toolbar. */
export interface CanvasHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  fit: () => void;
}

interface FlowGraphProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  layout: LayoutResult | null;
  selectedId: string | null;
  focus: Focus | null;
  dimmedIds: Set<string>;
  traceIds: Set<string> | null;
  minimap: boolean;
  noMatches: boolean;
  onSelect: (id: string | null) => void;
  onResetFilters: () => void;
}

interface CanvasProps extends FlowGraphProps {
  handleRef: Ref<CanvasHandle>;
}

function FlowCanvas({
  nodes,
  edges,
  layout,
  selectedId,
  focus,
  dimmedIds,
  traceIds,
  minimap,
  noMatches,
  onSelect,
  onResetFilters,
  handleRef,
}: CanvasProps) {
  const { fitView, setCenter, getZoom, zoomIn, zoomOut } = useReactFlow();

  useImperativeHandle(
    handleRef,
    () => ({
      zoomIn: () => zoomIn({ duration: 200 }),
      zoomOut: () => zoomOut({ duration: 200 }),
      fit: () => fitView({ padding: 0.12, duration: 300 }),
    }),
    [zoomIn, zoomOut, fitView],
  );

  const flowNodes = useMemo<Array<AuditFlowNode | LaneFlowNode>>(() => {
    if (!layout) return [];
    const stats = layerStats(nodes);
    const lanes: LaneFlowNode[] = layout.lanes.map((lane) => ({
      id: `lane-${lane.layer}`,
      type: "lane",
      position: { x: lane.x, y: lane.y },
      width: lane.width,
      height: lane.height,
      zIndex: -1,
      selectable: false,
      draggable: false,
      focusable: false,
      connectable: false,
      data: { layer: lane.layer, count: stats[lane.layer].nodes, gaps: stats[lane.layer].gaps },
    }));

    const cards: AuditFlowNode[] = nodes.flatMap((node) => {
      const pos = layout.positions[node.id];
      if (!pos) return [];
      const dimmed = dimmedIds.has(node.id) || (traceIds !== null && !traceIds.has(node.id));
      return [
        {
          id: node.id,
          type: "audit",
          position: pos,
          width: NODE_W,
          height: NODE_H,
          data: { node, selected: node.id === selectedId, dimmed },
        },
      ];
    });

    return [...lanes, ...cards];
  }, [nodes, layout, selectedId, dimmedIds, traceIds]);

  const flowEdges = useMemo<Edge[]>(() => {
    const layerOf = new Map(nodes.map((n) => [n.id, n.layer]));
    const hasFilter = dimmedIds.size > 0;

    return edges.map((edge) => {
      const active = selectedId !== null && (edge.from === selectedId || edge.to === selectedId);
      const inTrace = traceIds === null || (traceIds.has(edge.from) && traceIds.has(edge.to));
      const inFilter = !hasFilter || !dimmedIds.has(edge.from) || !dimmedIds.has(edge.to);
      const visible = inTrace && inFilter;
      const crossLayer = layerOf.get(edge.from) !== layerOf.get(edge.to);
      const color = !visible ? MUTED_EDGE : active ? BRAND : edge.kind === "db" ? DB : CALL;

      return {
        id: `${edge.from}->${edge.to}`,
        source: edge.from,
        target: edge.to,
        type: "default",
        markerEnd: { type: MarkerType.ArrowClosed, color, width: 16, height: 16 },
        style: {
          stroke: color,
          strokeWidth: !visible ? 1 : active ? 2.2 : 1.4,
          strokeDasharray: edge.kind === "db" ? "6 5" : undefined,
          opacity: visible ? 1 : 0.1,
        },
        animated: traceIds !== null && inTrace && crossLayer,
      };
    });
  }, [edges, nodes, selectedId, dimmedIds, traceIds]);

  // Re-fit when a new layout arrives (new project, first load, or direction change).
  useEffect(() => {
    if (!layout) return;
    const t = window.setTimeout(() => fitView({ padding: 0.12, duration: 300 }), 50);
    return () => window.clearTimeout(t);
  }, [layout, fitView]);

  // Selection from the list: pan the camera to the chosen node.
  useEffect(() => {
    if (!focus || !layout) return;
    const pos = layout.positions[focus.id];
    if (!pos) return;
    setCenter(pos.x + NODE_W / 2, pos.y + NODE_H / 2, { zoom: Math.max(getZoom(), 0.95), duration: 450 });
  }, [focus, layout, setCenter, getZoom]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {noMatches && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-warn-line bg-warn-soft px-4 py-2.5 text-sm text-warn">
          <span>Tidak ada komponen yang cocok dengan pencarian atau filter ini.</span>
          <button type="button" onClick={onResetFilters} className="font-semibold underline underline-offset-2">
            Hapus filter
          </button>
        </div>
      )}

      <div className="relative h-[520px] min-h-0 flex-1 bg-canvas xl:h-auto">
        {!layout && (
          <div className="absolute inset-0 z-10 grid place-items-center text-sm text-muted">
            Menata tata letak komponen…
          </div>
        )}
        <ReactFlow
          nodes={flowNodes}
          edges={flowEdges}
          nodeTypes={nodeTypes}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable
          onNodeClick={(_, node) => {
            if (node.type === "audit") onSelect(node.id);
          }}
          onPaneClick={() => onSelect(null)}
          minZoom={0.2}
          maxZoom={1.6}
          defaultEdgeOptions={{ type: "default" }}
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="#d5dae4" />
          {minimap && (
            <MiniMap
              pannable
              zoomable
              maskColor="rgba(245, 246, 250, 0.7)"
              nodeColor={(node) => {
                if (node.type !== "audit") return "transparent";
                const data = node.data as AuditNodeData;
                return data.node.hasControlGap ? "#e5484d" : "#b9c1d0";
              }}
              className="!rounded-lg !border !border-line !bg-surface !shadow-sm"
            />
          )}
        </ReactFlow>
      </div>

      <ul
        aria-label="Arti status dan garis"
        className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line bg-surface px-4 py-2.5 text-xs text-muted"
      >
        {(["ok", "warn", "risk"] as Status[]).map((status) => (
          <li key={status} className="flex items-center gap-1.5">
            <StatusBadge status={status} variant="compact" />
            {STATUS_META[status].label}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span className="h-0.5 w-5 bg-[#9aa3b5]" aria-hidden="true" /> Panggilan
        </li>
        <li className="flex items-center gap-1.5">
          <span className="w-5 border-t-2 border-dashed border-[#9333ea]" aria-hidden="true" /> Baca/tulis DB
        </li>
      </ul>
    </div>
  );
}

const FlowGraph = forwardRef<CanvasHandle, FlowGraphProps>(function FlowGraph(props, ref) {
  return (
    <ReactFlowProvider>
      <FlowCanvas {...props} handleRef={ref} />
    </ReactFlowProvider>
  );
});

export default FlowGraph;