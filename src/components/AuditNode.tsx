import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import Icon from "./Icon";
import { LAYER_BY_ID, TAG_STYLE } from "../data";
import { NODE_H, NODE_W } from "../lib/layout";
import type { GraphNode } from "../lib/types";

export interface AuditNodeData extends Record<string, unknown> {
  node: GraphNode;
  selected: boolean;
  dimmed: boolean;
}

export type AuditFlowNode = Node<AuditNodeData, "audit">;

export default function AuditNode({ data }: NodeProps<AuditFlowNode>) {
  const { node, selected, dimmed } = data;
  const layer = LAYER_BY_ID[node.layer];
  const gap = node.hasControlGap;

  return (
    <div
      className={`relative rounded-xl border bg-surface px-3 py-2.5 shadow-sm transition-[opacity,box-shadow] duration-150 ${
        gap ? "border-2 border-alert shadow-[0_0_0_3px_rgba(229,72,77,0.22)]" : "border-line"
      } ${selected ? "ring-4 ring-brand/20 border-brand" : ""} ${dimmed ? "opacity-30 saturate-50" : ""}`}
      style={{ width: NODE_W, height: NODE_H }}
    >
      <Handle type="target" position={Position.Top} className="!h-2 !w-2 !border-0 !bg-faint" />

      <div className="flex items-start gap-2.5">
        <span
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg"
          style={{ color: layer.color, background: layer.tint }}
        >
          <Icon name={layer.icon} size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold leading-tight">{node.className}</p>
          <p className="truncate font-mono text-xs text-muted">{node.method ? `${node.method}()` : node.kind}</p>
        </div>
        {gap && (
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-alert text-white" title="Control Gap">
            <Icon name="alert" size={13} />
            <span className="sr-only">Control Gap</span>
          </span>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1">
        {node.tags.map((tag) => (
          <span key={tag} className={`rounded-md border px-1.5 py-px text-[11px] font-semibold ${TAG_STYLE[tag]}`}>
            {tag}
          </span>
        ))}
        {node.dbMutations > 0 && (
          <span className="ml-auto text-[11px] font-medium text-violet-700">{node.dbMutations} mutasi</span>
        )}
      </div>

      <Handle type="source" position={Position.Bottom} className="!h-2 !w-2 !border-0 !bg-faint" />
    </div>
  );
}
