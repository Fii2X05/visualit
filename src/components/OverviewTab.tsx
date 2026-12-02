import React from "react";
import {
  type GraphNode,
  type LayerId,
  nodeTitle,
} from "../lib/types";

interface OverviewTabProps {
  projectName: string;
  scannedFiles: number;
  nodes: GraphNode[];
  onSelectNode: (nodeId: string) => void;
  onNavigateTab: (tab: "overview" | "flow" | "findings" | "compliance") => void;
}

const LAYERS: { key: LayerId; label: string; desc: string }[] = [
  { key: "presentation", label: "Presentation", desc: "Antarmuka & pemanggilan API klien" },
  { key: "coordination", label: "Coordination", desc: "Routes, Controllers & Middleware otorisasi" },
  { key: "services", label: "Services", desc: "Logika bisnis & integrasi layanan eksternal" },
  { key: "persistence", label: "Persistence", desc: "Models, Repositories & mutasi database" },
];

export const OverviewTab: React.FC<OverviewTabProps> = ({
  projectName,
  scannedFiles,
  nodes,
  onSelectNode,
  onNavigateTab,
}) => {
  const totalNodes = nodes.length;
  const mutationNodes = nodes.filter((n) => n.dbMutations > 0 || n.tags.includes("DB"));
  const gapNodes = nodes.filter((n) => n.hasControlGap);
  const protectedMutations = mutationNodes.filter((n) => !n.hasControlGap).length;
  const readinessScore =
    mutationNodes.length > 0
      ? Math.round((protectedMutations / mutationNodes.length) * 100)
      : 100;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Baris 1: 4 Metrik Utama */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/90 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Skor Kesiapan Audit
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-semibold text-slate-900">{readinessScore}%</span>
            <span className="text-xs text-emerald-600 font-medium">terlindungi</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {protectedMutations} dari {mutationNodes.length} titik mutasi lolos kontrol
          </p>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Cakupan Pemindaian
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-semibold text-slate-900">{scannedFiles}</span>
            <span className="text-xs text-slate-500">file sumber</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">{totalNodes} komponen metode dipetakan</p>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Titik Mutasi DB
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-semibold text-violet-600">
              {mutationNodes.length}
            </span>
            <span className="text-xs text-slate-500">komponen tulis</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">INSERT, UPDATE, DELETE & Save</p>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Control Gap
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-semibold text-rose-600">{gapNodes.length}</span>
            <span className="text-xs text-rose-500 font-medium">perlu perbaikan</span>
          </div>
          <button
            onClick={() => onNavigateTab("findings")}
            className="mt-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
          >
            Tinjau semua temuan →
          </button>
        </div>
      </div>

      {/* Baris 2: Distribusi Lapisan Arsitektur */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Distribusi Komponen & Risiko per Lapisan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pemetaan arsitektur proyek{" "}
              <span className="font-medium text-slate-700">{projectName}</span>
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Terkontrol
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" /> Control Gap
            </span>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {LAYERS.map((layer) => {
            const layerNodes = nodes.filter((n) => n.layer === layer.key);
            const layerGaps = layerNodes.filter((n) => n.hasControlGap).length;
            const safeCount = layerNodes.length - layerGaps;
            const safePct = layerNodes.length > 0 ? (safeCount / layerNodes.length) * 100 : 100;

            return (
              <div key={layer.key} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <div>
                    <span className="font-semibold text-slate-800">{layer.label}</span>
                    <span className="text-slate-400 ml-2">— {layer.desc}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-slate-600 font-medium">
                      {layerNodes.length} komponen
                    </span>
                    {layerGaps > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 font-medium">
                        {layerGaps} gap
                      </span>
                    )}
                  </div>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden flex">
                  {layerNodes.length > 0 ? (
                    <>
                      <div
                        style={{ width: `${safePct}%` }}
                        className="bg-emerald-500 transition-all duration-300"
                      />
                      <div
                        style={{ width: `${100 - safePct}%` }}
                        className="bg-rose-500 transition-all duration-300"
                      />
                    </>
                  ) : (
                    <div className="w-full bg-slate-200/60" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Baris 3: Daftar Prioritas Titik Mutasi */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Titik Mutasi Data Terdeteksi
          </h2>
          <span className="text-xs text-slate-400">
            Klik komponen untuk melacak pada alur kode
          </span>
        </div>

        {mutationNodes.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            Tidak ada operasi mutasi database yang terdeteksi pada proyek ini.
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-medium text-slate-400 uppercase tracking-wider bg-slate-50/50">
                <th className="py-2.5 px-6">Komponen / Metode</th>
                <th className="py-2.5 px-4">Lapisan</th>
                <th className="py-2.5 px-4">Kontrol Aktif</th>
                <th className="py-2.5 px-6 text-right">Status Audit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {mutationNodes.slice(0, 8).map((node) => (
                <tr
                  key={node.id}
                  onClick={() => onSelectNode(node.id)}
                  className="hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  <td className="py-3 px-6 font-medium text-slate-800">
                    {nodeTitle(node)}
                    <span className="block text-[11px] font-normal text-slate-400 truncate max-w-md">
                      {node.file}:{node.line}
                    </span>
                  </td>
                  <td className="py-3 px-4 capitalize text-slate-600">{node.layer}</td>
                  <td className="py-3 px-4">
                    <div className="flex flex-wrap gap-1.5">
                      {node.tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-3 px-6 text-right">
                    {node.hasControlGap ? (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-600">
                        Control Gap
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-600">
                        Terkendali
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};