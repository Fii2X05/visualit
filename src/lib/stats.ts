import { LAYERS } from "../data";
import type { AnalysisReport, GraphEdge, GraphNode, LayerId } from "./types";

export type QuickFilter = "all" | "gap" | "db" | "Auth" | "Log";

export interface Summary {
  totalFiles: number;
  totalNodes: number;
  dbMutations: number;
  controlGaps: number;
  worstLayer: { name: string; gaps: number } | null;
}

/** All numbers the UI shows are derived here, never hardcoded. */
export function summarize(report: AnalysisReport): Summary {
  const gapsByLayer = countBy(report.nodes, (n) => n.layer, (n) => n.hasControlGap);
  const worst = LAYERS.map((l) => ({ name: l.name, gaps: gapsByLayer[l.id] }))
    .sort((a, b) => b.gaps - a.gaps)[0];

  return {
    totalFiles: report.scannedFiles,
    totalNodes: report.nodes.length,
    dbMutations: report.nodes.reduce((sum, n) => sum + n.dbMutations, 0),
    controlGaps: report.nodes.filter((n) => n.hasControlGap).length,
    worstLayer: worst && worst.gaps > 0 ? worst : null,
  };
}

export interface LayerStat {
  nodes: number;
  gaps: number;
}

export function layerStats(nodes: GraphNode[]): Record<LayerId, LayerStat> {
  const result = {} as Record<LayerId, LayerStat>;
  for (const layer of LAYERS) result[layer.id] = { nodes: 0, gaps: 0 };
  for (const node of nodes) {
    result[node.layer].nodes += 1;
    if (node.hasControlGap) result[node.layer].gaps += 1;
  }
  return result;
}

export function quickFilterCounts(nodes: GraphNode[]): Record<QuickFilter, number> {
  return {
    all: nodes.length,
    gap: nodes.filter((n) => n.hasControlGap).length,
    db: nodes.filter((n) => n.dbMutations > 0).length,
    Auth: nodes.filter((n) => n.tags.includes("Auth")).length,
    Log: nodes.filter((n) => n.tags.includes("Log")).length,
  };
}

export function matchesQuickFilter(node: GraphNode, filter: QuickFilter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "gap":
      return node.hasControlGap;
    case "db":
      return node.dbMutations > 0;
    default:
      return node.tags.includes(filter);
  }
}

/** Every node that can reach `id` or be reached from it (the full chain). */
export function traceSet(id: string, edges: GraphEdge[]): Set<string> {
  const result = new Set<string>([id]);
  reach(id, edges, "down", result);
  reach(id, edges, "up", result);
  return result;
}

/** "down" follows dependencies (from -> to); "up" follows callers (to -> from). */
function reach(start: string, edges: GraphEdge[], direction: "down" | "up", out: Set<string>) {
  const queue = [start];
  while (queue.length) {
    const current = queue.shift() as string;
    for (const edge of edges) {
      const next =
        direction === "down" && edge.from === current ? edge.to
        : direction === "up" && edge.to === current ? edge.from
        : null;
      if (next && !out.has(next)) {
        out.add(next);
        queue.push(next);
      }
    }
  }
}

export function countBy<T, K extends string>(
  items: T[],
  key: (item: T) => K,
  count: (item: T) => boolean,
): Record<K, number> {
  const result = {} as Record<K, number>;
  for (const item of items) {
    const k = key(item);
    result[k] = (result[k] ?? 0) + (count(item) ? 1 : 0);
  }
  return result;
}

export function relativeTime(iso: string, now = Date.now()): string {
  const minutes = Math.round((now - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}
