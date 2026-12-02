import Icon from "./Icon";
import { LAYERS } from "../data";
import type { LayerStat } from "../lib/stats";
import type { LayerId } from "../lib/types";

export type LayerFilter = "all" | LayerId;

interface LayerPickerProps {
  active: LayerFilter;
  onChange: (value: LayerFilter) => void;
  stats: Record<LayerId, LayerStat>;
  totalNodes: number;
  totalGaps: number;
}

export default function LayerPicker({ active, onChange, stats, totalNodes, totalGaps }: LayerPickerProps) {
  return (
    <div role="group" aria-label="Filter lapisan" className="grid grid-cols-2 gap-2.5 px-6 pb-5 xl:grid-cols-5">
      <button
        type="button"
        aria-pressed={active === "all"}
        onClick={() => onChange("all")}
        className={`flex items-center gap-3 rounded-xl border bg-surface p-3 text-left shadow-sm transition-all hover:shadow-md ${
          active === "all" ? "border-ink ring-1 ring-ink" : "border-line"
        }`}
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-ink text-white">
          <Icon name="map" size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">Semua lapisan</span>
          <span className="block truncate text-xs text-muted">{totalNodes} node</span>
        </span>
        <GapBadge count={totalGaps} />
      </button>

      {LAYERS.map((layer) => {
        const isActive = active === layer.id;
        const stat = stats[layer.id];
        return (
          <button
            key={layer.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(layer.id)}
            className={`flex items-center gap-3 rounded-xl border bg-surface p-3 text-left shadow-sm transition-all hover:shadow-md ${
              isActive ? "ring-1" : "border-line"
            }`}
            style={isActive ? { borderColor: layer.color, boxShadow: `0 0 0 1px ${layer.color}` } : undefined}
          >
            <span
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg"
              style={{ color: layer.color, background: layer.tint }}
            >
              <Icon name={layer.icon} size={17} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block whitespace-nowrap text-sm font-semibold">{layer.name}</span>
              <span className="block truncate text-xs text-muted">{stat.nodes} node</span>
            </span>
            <GapBadge count={stat.gaps} />
          </button>
        );
      })}
    </div>
  );
}

function GapBadge({ count }: { count: number }) {
  if (count === 0) {
    return <span className="shrink-0 rounded-md bg-canvas px-1.5 py-0.5 text-xs font-medium text-muted">0 gap</span>;
  }
  return (
    <span className="shrink-0 rounded-md bg-alert px-1.5 py-0.5 text-xs font-bold tabular-nums text-white" aria-label={`${count} control gap`}>
      {count} gap
    </span>
  );
}
