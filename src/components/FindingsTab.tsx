import React, { useState } from "react";
import { type GraphNode, type LayerId, nodeTitle } from "../lib/types";

interface FindingsTabProps {
  nodes: GraphNode[];
  onInspectInGraph: (nodeId: string) => void;
}

export const FindingsTab: React.FC<FindingsTabProps> = ({ nodes, onInspectInGraph }) => {
  const [search, setSearch] = useState("");
  const [layerFilter, setLayerFilter] = useState<"all" | LayerId>("all");
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  const allGaps = nodes.filter((n) => n.hasControlGap);

  const filteredGaps = allGaps.filter((node) => {
    const matchesLayer = layerFilter === "all" || node.layer === layerFilter;
    const title = nodeTitle(node).toLowerCase();
    const reason = (node.gapAlert?.message ?? node.finding?.title ?? "").toLowerCase();
    const matchesSearch =
      title.includes(search.toLowerCase()) ||
      node.file.toLowerCase().includes(search.toLowerCase()) ||
      reason.includes(search.toLowerCase());
    return matchesLayer && matchesSearch;
  });

  const toggleDismiss = (id: string) => {
    setDismissedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      {/* Bilah Filter Datar */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {(["all", "presentation", "coordination", "services", "persistence"] as const).map(
            (layer) => (
              <button
                key={layer}
                onClick={() => setLayerFilter(layer)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                  layerFilter === layer
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                {layer === "all" ? `Semua Lapisan (${allGaps.length})` : layer}
              </button>
            )
          )}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari metode, file, atau jenis celah..."
          className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg w-full sm:w-64 focus:outline-none focus:border-indigo-500"
        />
      </div>

      {/* Tabel Temuan Audit */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden">
        {filteredGaps.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              Tidak ada temuan Control Gap yang cocok
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Semua titik mutasi pada filter ini telah dilengkapi otorisasi dan audit log.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-400 uppercase tracking-wider bg-slate-50/50">
                <th className="py-3 px-6">ID & Komponen</th>
                <th className="py-3 px-4">Lapisan</th>
                <th className="py-3 px-4">Deskripsi Celah Kontrol</th>
                <th className="py-3 px-4">Baris Pemicu</th>
                <th className="py-3 px-6 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredGaps.map((node, index) => {
                const isDismissed = dismissedIds.includes(node.id);
                const description =
                  node.gapAlert?.message ??
                  node.finding?.title ??
                  "Mutasi data terdeteksi tanpa otorisasi atau audit log";

                return (
                  <tr
                    key={node.id}
                    className={isDismissed ? "bg-slate-50/70 opacity-60" : "hover:bg-slate-50/50"}
                  >
                    <td className="py-4 px-6 align-top">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-rose-600">
                          GAP-{String(index + 1).padStart(3, "0")}
                        </span>
                        <span className="font-semibold text-slate-800">{nodeTitle(node)}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 break-all">
                        {node.file} (Baris {node.line}–{node.endLine})
                      </p>
                    </td>

                    <td className="py-4 px-4 align-top capitalize text-slate-600">
                      {node.layer}
                    </td>

                    <td className="py-4 px-4 align-top">
                      <span className="text-slate-700 font-medium">{description}</span>
                      {node.finding?.fix && (
                        <span className="block text-[11px] text-slate-400 mt-1">
                          Saran: {node.finding.fix}
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-4 align-top font-mono text-[11px] text-violet-700">
                      {node.gapAlert
                        ? `Baris ${node.gapAlert.line}`
                        : node.calls.length > 0
                        ? `${node.calls[0].expression} (L${node.calls[0].line})`
                        : `Baris ${node.line}`}
                    </td>

                    <td className="py-4 px-6 align-top text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => toggleDismiss(node.id)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 font-medium"
                      >
                        {isDismissed ? "Pulihkan" : "Abaikan"}
                      </button>
                      <button
                        onClick={() => onInspectInGraph(node.id)}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 font-medium"
                      >
                        Lihat Alur
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};