import ELK from "elkjs/lib/elk.bundled.js";
import { LAYERS } from "../data";
import type { GraphEdge, GraphNode, LayerId } from "./types";

export const NODE_W = 248;
export const NODE_H = 104;
const LANE_PAD = 36;

export type FlowDirection = "DOWN" | "RIGHT";

export interface LaneBox {
  layer: LayerId;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LayoutResult {
  positions: Record<string, { x: number; y: number }>;
  lanes: LaneBox[];
  width: number;
  height: number;
}

const elk = new ELK();

/**
 * Hierarchical top-to-bottom layout. Each layer becomes an ELK partition, so
 * Presentation sits on top and Persistence at the bottom, and nodes inside a
 * layer stay in their own band. Coordinates come from ELK; nothing is hardcoded.
 */
export async function layoutGraph(
  nodes: GraphNode[],
  edges: GraphEdge[],
  direction: FlowDirection = "DOWN",
): Promise<LayoutResult> {
  const partitionOf = (layer: LayerId) => String(LAYERS.findIndex((l) => l.id === layer));

  const result = await elk.layout({
    id: "root",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": direction,
      "elk.partitioning.activate": "true",
      "elk.spacing.nodeNode": "40",
      "elk.layered.spacing.nodeNodeBetweenLayers": "84",
      "elk.layered.nodePlacement.strategy": "BRANDES_KOEPF",
      "elk.edgeRouting": "ORTHOGONAL",
      "elk.padding": "[top=28,left=28,bottom=28,right=28]",
    },
    children: nodes.map((node) => ({
      id: node.id,
      width: NODE_W,
      height: NODE_H,
      layoutOptions: { "elk.partitioning.partition": partitionOf(node.layer) },
    })),
    edges: edges.map((edge, index) => ({
      id: `e${index}`,
      sources: [edge.from],
      targets: [edge.to],
    })),
  });

  const positions: LayoutResult["positions"] = {};
  for (const child of result.children ?? []) {
    positions[child.id] = { x: child.x ?? 0, y: child.y ?? 0 };
  }

  // ELK's typed result has no overall size, so derive it from the placed nodes plus the outer padding.
  const placed = Object.values(positions);
  const width = placed.length ? Math.max(...placed.map((p) => p.x)) + NODE_W + 28 : 0;
  const height = placed.length ? Math.max(...placed.map((p) => p.y)) + NODE_H + 28 : 0;

  // One band per layer: horizontal rows for DOWN, vertical columns for RIGHT.
  const lanes: LaneBox[] = [];
  for (const layer of LAYERS) {
    const members = nodes.filter((n) => n.layer === layer.id).map((n) => positions[n.id]);
    if (members.length === 0) continue;
    if (direction === "DOWN") {
      const top = Math.min(...members.map((p) => p.y));
      const bottom = Math.max(...members.map((p) => p.y + NODE_H));
      lanes.push({ layer: layer.id, x: 0, y: top - LANE_PAD, width, height: bottom - top + LANE_PAD + 16 });
    } else {
      const left = Math.min(...members.map((p) => p.x));
      const right = Math.max(...members.map((p) => p.x + NODE_W));
      lanes.push({ layer: layer.id, x: left - LANE_PAD, y: 0, width: right - left + LANE_PAD * 2, height });
    }
  }

  return { positions, lanes, width, height };
}
