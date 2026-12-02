import Icon from "./Icon";
import StatusBadge from "./StatusBadge";
import { LAYER_BY_ID, TAG_STYLE } from "../data";
import { nodeStatus, nodeTitle, type GraphNode } from "../lib/types";

interface NodeListProps {
  nodes: GraphNode[];
  selectedId: string | null;
  /** Selecting a row also pans the canvas to that node (handled by the parent). */
  onSelect: (id: string) => void;
}

export default function NodeList({ nodes, selectedId, onSelect }: NodeListProps) {
  if (nodes.length === 0) {
    return (
      <div className="grid h-[520px] flex-1 place-items-center p-10 text-center text-sm text-muted xl:h-auto">
        Tidak ada komponen yang cocok. Coba kata kunci lain atau ubah filter.
      </div>
    );
  }

  return (
    <div className="h-[520px] min-h-0 flex-1 overflow-auto xl:h-auto">
      <table className="w-full min-w-[720px] border-collapse text-sm">
        <caption className="sr-only">Daftar class dan method</caption>
        <thead className="sticky top-0 z-10 bg-surface text-left text-xs font-semibold text-muted">
          <tr className="border-b border-line">
            <th scope="col" className="px-5 py-3 font-semibold">Class::method</th>
            <th scope="col" className="px-3 py-3 font-semibold">Lapisan</th>
            <th scope="col" className="px-3 py-3 font-semibold">Tag</th>
            <th scope="col" className="px-3 py-3 text-right font-semibold">Mutasi DB</th>
            <th scope="col" className="px-3 py-3 font-semibold">Status</th>
          </tr>
        </thead>
        <tbody>
          {nodes.map((node) => {
            const layer = LAYER_BY_ID[node.layer];
            const selected = node.id === selectedId;
            return (
              <tr
                key={node.id}
                className={`border-b border-line transition-colors hover:bg-canvas ${selected ? "bg-brand-soft/60" : ""}`}
              >
                <td className="px-5 py-2.5">
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSelect(node.id)}
                    className="flex min-w-0 items-center gap-3 text-left"
                  >
                    <span
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg"
                      style={{ color: layer.color, background: layer.tint }}
                    >
                      <Icon name={layer.icon} size={16} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-mono text-[13px] font-semibold text-ink">{nodeTitle(node)}</span>
                      <span className="block truncate text-xs text-muted">
                        {node.file}:{node.line}
                      </span>
                    </span>
                  </button>
                </td>
                <td className="px-3 py-2.5 text-muted">{layer.name}</td>
                <td className="px-3 py-2.5">
                  <div className="flex gap-1">
                    {node.tags.map((tag) => (
                      <span key={tag} className={`rounded-md border px-1.5 py-px text-[11px] font-semibold ${TAG_STYLE[tag]}`}>
                        {tag}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-muted">{node.dbMutations || "–"}</td>
                <td className="px-3 py-2.5">
                  <StatusBadge status={nodeStatus(node)} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
