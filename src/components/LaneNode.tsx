import type { Node, NodeProps } from "@xyflow/react";
import Icon from "./Icon";
import { LAYER_BY_ID } from "../data";
import type { LayerId } from "../lib/types";

export interface LaneNodeData extends Record<string, unknown> {
  layer: LayerId;
  count: number;
  gaps: number;
}

export type LaneFlowNode = Node<LaneNodeData, "lane">;

/** Non-interactive background band for one layer. Rendered behind the cards. */
export default function LaneNode({ data }: NodeProps<LaneFlowNode>) {
  const layer = LAYER_BY_ID[data.layer];
  return (
    <div className="pointer-events-none h-full w-full rounded-2xl border border-line bg-surface/70">
      <div className="absolute left-5 top-3 flex items-center gap-2">
        <span
          className="grid h-6 w-6 place-items-center rounded-md"
          style={{ color: layer.color, background: layer.tint }}
        >
          <Icon name={layer.icon} size={14} />
        </span>
        <span className="text-sm font-semibold text-ink">{layer.name}</span>
        <span className="text-xs text-muted">{data.count} komponen</span>
        {data.gaps > 0 && (
          <span className="rounded-full bg-alert px-2 py-px text-[11px] font-semibold text-white">{data.gaps} gap</span>
        )}
      </div>
    </div>
  );
}
