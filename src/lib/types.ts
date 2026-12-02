import type { IconName } from "../components/Icon";

/* ------------------------------------------------------------------ *
 * Analysis contract
 *
 * This is what the Rust backend returns from `analyze_project(path)`.
 * Keep it in sync with the serde structs in src-tauri (camelCase).
 * ------------------------------------------------------------------ */

export type LayerId = "presentation" | "coordination" | "services" | "persistence";
export type Tag = "Auth" | "Log" | "DB";
export type EdgeKind = "call" | "db";
export type Status = "ok" | "warn" | "risk";

export interface Finding {
  title: string;
  summary: string;
  impact: string;
  fix: string;
}

/** A call made from inside this node's method. Clicking it jumps to `targetId`. */
export interface CallSite {
  line: number;
  /** The source line, trimmed, shown in the call list. */
  expression: string;
  /** Node id of the callee, or null for code outside the analyzed graph. */
  targetId: string | null;
  targetLabel?: string;
}

/** Points at the exact line that breaks a control. */
export interface GapAlert {
  line: number;
  message: string;
}

export interface GraphNode {
  id: string;
  className: string;
  /** null for classes/models that are not a single method. */
  method: string | null;
  layer: LayerId;
  /** Short role label, e.g. "REST Controller". */
  kind: string;
  file: string;
  line: number;
  tags: Tag[];
  /** Number of write points (INSERT/UPDATE/DELETE) found in this node. */
  dbMutations: number;
  hasControlGap: boolean;
  finding?: Finding;
  /** Last line of the method/class body. `line` is the first. */
  endLine: number;
  calls: CallSite[];
  gapAlert?: GapAlert;
  owner: string;
  complexity: number;
  changed: string;
}

/** Node as produced by the analyzer before `calls`/`gapAlert` are resolved. */
export type BaseNode = Omit<GraphNode, "endLine" | "calls" | "gapAlert">;

export interface GraphEdge {
  from: string;
  to: string;
  kind: EdgeKind;
}

export interface AnalysisReport {
  projectPath: string;
  scannedAt: string;
  durationMs: number;
  scannedFiles: number;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

/** Progress payload emitted on the `scan-progress` event. */
export interface ScanProgress {
  phase: "discovering" | "parsing" | "linking" | "done";
  filesDone: number;
  filesTotal: number;
}

export interface Layer {
  id: LayerId;
  name: string;
  icon: IconName;
  color: string;
  tint: string;
}

export function nodeStatus(node: GraphNode): Status {
  if (node.hasControlGap) return "risk";
  if (node.finding) return "warn";
  return "ok";
}

export function nodeTitle(node: GraphNode): string {
  return node.method ? `${node.className}::${node.method}()` : node.className;
}
