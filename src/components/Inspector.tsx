import { useState, type ReactNode } from "react";
import Icon from "./Icon";
import StatusBadge from "./StatusBadge";
import SourceViewer, { type SourceMarker } from "./SourceViewer";
import { LAYER_BY_ID, STATUS_META, TAG_STYLE } from "../data";
import { useSourceRange } from "../lib/useSource";
import { nodeStatus, nodeTitle, type GraphEdge, type GraphNode } from "../lib/types";

type Tab = "summary" | "relations";

interface InspectorProps {
  node: GraphNode;
  edges: GraphEdge[];
  nodesById: Record<string, GraphNode>;
  projectPath: string;
  added: boolean;
  traceActive: boolean;
  onToggleTrace: () => void;
  onToggleAdded: () => void;
  onSelect: (id: string) => void;
  onClose: () => void;
}

function Block({ title, children, aside }: { title: string; children: ReactNode; aside?: string }) {
  return (
    <section className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        {aside && <span className="min-w-0 truncate font-mono text-xs text-faint">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

function ComplexityMeter({ value }: { value: number }) {
  const level =
    value >= 15 ? { label: "Tinggi", text: "text-warn", bar: "bg-warn" }
    : value >= 8 ? { label: "Sedang", text: "text-muted", bar: "bg-brand" }
    : { label: "Rendah", text: "text-ok", bar: "bg-ok" };
  const percent = Math.min(100, (value / 20) * 100);
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <span className={`block h-full rounded-full ${level.bar}`} style={{ width: `${percent}%` }} />
      </span>
      <span className="tabular-nums">{value}</span>
      <span className={`text-xs font-medium ${level.text}`}>{level.label}</span>
    </span>
  );
}

function RelationButton({ node, onSelect }: { node: GraphNode; onSelect: (id: string) => void }) {
  const layer = LAYER_BY_ID[node.layer];
  return (
    <button
      type="button"
      onClick={() => onSelect(node.id)}
      className="flex w-full items-center gap-3 rounded-lg border border-line bg-surface p-2.5 text-left transition-colors hover:border-brand/40 hover:bg-brand-soft/40"
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md" style={{ color: layer.color, background: layer.tint }}>
        <Icon name={layer.icon} size={15} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-mono text-[13px] font-medium">{nodeTitle(node)}</span>
        <span className="block truncate text-xs text-muted">{layer.name}</span>
      </span>
      {node.hasControlGap && <span className="h-2 w-2 shrink-0 rounded-full bg-alert" aria-label="Control Gap" />}
      <Icon name="arrow" size={15} className="shrink-0 text-faint" />
    </button>
  );
}

export default function Inspector({
  node,
  edges,
  nodesById,
  projectPath,
  added,
  traceActive,
  onToggleTrace,
  onToggleAdded,
  onSelect,
  onClose,
}: InspectorProps) {
  const [tab, setTab] = useState<Tab>("summary");
  const [activeLine, setActiveLine] = useState<number | null>(null);
  const layer = LAYER_BY_ID[node.layer];
  const finding = node.finding;
  const gap = node.gapAlert;
  const status = nodeStatus(node);
  const meta = STATUS_META[status];
  const source = useSourceRange(projectPath, node.file, node.line, node.endLine);

  const dependsOn = edges.filter((e) => e.from === node.id).map((e) => nodesById[e.to]).filter(Boolean);
  const usedBy = edges.filter((e) => e.to === node.id).map((e) => nodesById[e.from]).filter(Boolean);

  const markers: SourceMarker[] = [
    ...(node.hasControlGap && gap ? [{ line: gap.line, tone: "gap" as const }] : []),
    ...node.calls.map((call) => ({ line: call.line, tone: "call" as const })),
  ];

  return (
    <aside
      aria-label={`Detail ${nodeTitle(node)}`}
      className="flex min-h-0 w-full shrink-0 flex-col border-t border-line bg-surface xl:w-[390px] xl:border-t-0 xl:border-l"
    >
      <header className="flex items-start gap-3 border-b border-line p-5">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl" style={{ color: layer.color, background: layer.tint }}>
          <Icon name={layer.icon} size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted">{layer.name} · {node.kind}</p>
          <h2 className="mt-0.5 truncate font-mono text-[15px] font-semibold">{nodeTitle(node)}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <StatusBadge status={status} />
            {node.tags.map((tag) => (
              <span key={tag} className={`rounded-md border px-1.5 py-px text-[11px] font-semibold ${TAG_STYLE[tag]}`}>
                {tag}
              </span>
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup detail"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-canvas hover:text-ink"
        >
          <Icon name="x" size={16} />
        </button>
      </header>

      <div role="tablist" aria-label="Bagian detail" className="flex gap-1 border-b border-line px-3">
        {(
          [
            { id: "summary", label: "Ringkasan" },
            { id: "relations", label: `Hubungan (${dependsOn.length + usedBy.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`relative h-11 px-2.5 text-sm font-medium transition-colors ${
              tab === item.id ? "text-brand" : "text-muted hover:text-ink"
            }`}
          >
            {item.label}
            {tab === item.id && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand" />}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5">
        {tab === "summary" ? (
          <>
            {node.hasControlGap && gap ? (
              <div role="alert" className="rounded-xl border-2 border-alert bg-risk-soft p-4 shadow-[0_0_0_3px_rgba(229,72,77,0.12)]">
                <p className="flex items-center gap-2 text-sm font-bold text-risk">
                  <Icon name="alert" size={16} />
                  Control Gap terdeteksi
                </p>
                {finding && <p className="mt-2 text-sm font-semibold">{finding.title}</p>}
                <p className="mt-1.5 text-sm leading-relaxed text-ink/85">{gap.message}</p>
                <button
                  type="button"
                  onClick={() => setActiveLine(gap.line)}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-surface px-2.5 py-1 font-mono text-xs font-medium text-risk ring-1 ring-risk-line hover:bg-white"
                >
                  Lihat baris {gap.line}
                  <Icon name="arrow" size={12} />
                </button>
              </div>
            ) : finding ? (
              <div className={`rounded-xl border p-4 ${meta.soft} ${meta.line}`}>
                <p className={`flex items-center gap-1.5 text-xs font-semibold ${meta.text}`}>
                  <Icon name={meta.icon} size={14} />
                  {meta.label}
                </p>
                <h3 className="mt-1.5 text-sm font-semibold">{finding.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink/80">{finding.summary}</p>
              </div>
            ) : (
              <div className="flex gap-3 rounded-xl border border-ok-line bg-ok-soft p-4">
                <Icon name="check" size={18} className="mt-0.5 shrink-0 text-ok" />
                <div>
                  <p className="text-sm font-semibold text-ok">Tidak ada temuan</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink/80">Pemeriksaan otomatis tidak menemukan masalah pada komponen ini.</p>
                </div>
              </div>
            )}

            {finding && (
              <>
                <Block title="Mengapa ini penting">
                  <p className="text-sm leading-relaxed text-ink/80">{finding.impact}</p>
                </Block>
                <Block title="Saran perbaikan">
                  <p className="flex gap-2.5 text-sm leading-relaxed text-ink/80">
                    <Icon name="lightbulb" size={17} className="mt-0.5 shrink-0 text-brand" />
                    <span>{finding.fix}</span>
                  </p>
                </Block>
              </>
            )}

            <Block title="Kode sumber" aside={`baris ${node.line}–${node.endLine}`}>
              {source.status === "loading" && (
                <div className="grid h-24 place-items-center rounded-xl bg-[#1d2231] text-xs text-slate-400">Membaca berkas…</div>
              )}
              {source.status === "error" && (
                <div role="alert" className="rounded-xl border border-risk-line bg-risk-soft p-3 text-xs text-risk">
                  Gagal membaca kode: {source.message}
                </div>
              )}
              {source.status === "ready" && (
                <SourceViewer startLine={node.line} lines={source.lines} markers={markers} activeLine={activeLine} />
              )}
            </Block>

            <Block title={`Panggilan di dalam method (${node.calls.length})`}>
              {node.calls.length === 0 ? (
                <p className="text-sm text-muted">Method ini tidak memanggil komponen lain.</p>
              ) : (
                <ul className="space-y-1.5">
                  {node.calls.map((call, index) => {
                    const target = call.targetId ? nodesById[call.targetId] : undefined;
                    const targetLayer = target ? LAYER_BY_ID[target.layer] : undefined;
                    const clickable = target !== undefined;
                    return (
                      <li key={`${call.line}-${index}`}>
                        <button
                          type="button"
                          disabled={!clickable}
                          onClick={() => target && onSelect(target.id)}
                          className={`flex w-full items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2 text-left transition-colors ${
                            clickable ? "hover:border-brand/40 hover:bg-brand-soft/40" : "cursor-default opacity-80"
                          }`}
                        >
                          <span className="w-9 shrink-0 font-mono text-xs text-faint tabular-nums">L{call.line}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-mono text-xs text-ink/85">{call.expression}</span>
                            <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                              <Icon name="arrow" size={12} className="shrink-0" />
                              {target ? (
                                <>
                                  <span className="truncate font-medium text-ink">{nodeTitle(target)}</span>
                                  {targetLayer && <span className="shrink-0">· {targetLayer.name}</span>}
                                </>
                              ) : (
                                <span className="truncate">{call.targetLabel ?? "di luar graph"}</span>
                              )}
                            </span>
                          </span>
                          {clickable && <Icon name="chevron" size={14} className="shrink-0 text-faint" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Block>

            <Block title="Detail komponen">
              <dl className="divide-y divide-line text-sm">
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-muted">Berkas</dt>
                  <dd className="min-w-0 truncate font-mono text-xs" title={node.file}>{node.file}:{node.line}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-muted">Mutasi database</dt>
                  <dd className="tabular-nums font-medium">{node.dbMutations}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-muted">Kompleksitas</dt>
                  <dd><ComplexityMeter value={node.complexity} /></dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-muted">Pemilik</dt>
                  <dd className="font-medium">{node.owner}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-muted">Terakhir diubah</dt>
                  <dd className="font-medium">{node.changed}</dd>
                </div>
              </dl>
            </Block>
          </>
        ) : (
          <>
            <Block title={`Bergantung pada (${dependsOn.length})`}>
              {dependsOn.length === 0 ? (
                <p className="text-sm text-muted">Tidak bergantung pada komponen lain.</p>
              ) : (
                <div className="space-y-2">
                  {dependsOn.map((item) => (
                    <RelationButton key={item.id} node={item} onSelect={onSelect} />
                  ))}
                </div>
              )}
            </Block>
            <Block title={`Dipakai oleh (${usedBy.length})`}>
              {usedBy.length === 0 ? (
                <p className="text-sm text-muted">Belum ada komponen yang memakai komponen ini.</p>
              ) : (
                <div className="space-y-2">
                  {usedBy.map((item) => (
                    <RelationButton key={item.id} node={item} onSelect={onSelect} />
                  ))}
                </div>
              )}
            </Block>
          </>
        )}
      </div>

      <footer className="space-y-2 border-t border-line p-4">
        <button
          type="button"
          aria-pressed={traceActive}
          onClick={onToggleTrace}
          className={`flex h-10 w-full items-center justify-center gap-2 rounded-lg border text-sm font-semibold transition-colors ${
            traceActive ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface text-ink hover:bg-canvas"
          }`}
        >
          <Icon name="route" size={16} />
          {traceActive ? "Hentikan Trace Cross-Layer" : "Trace Cross-Layer"}
        </button>

        {finding ? (
          <button
            type="button"
            aria-pressed={added}
            onClick={onToggleAdded}
            className={`flex h-10 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors ${
              added
                ? "border border-ok-line bg-ok-soft text-ok hover:bg-ok-soft/70"
                : "bg-brand text-white shadow-sm hover:bg-brand-hover"
            }`}
          >
            <Icon name={added ? "check" : "plus"} size={16} />
            {added ? "Sudah masuk temuan audit" : "Tambahkan ke temuan audit"}
          </button>
        ) : (
          <p className="text-center text-xs text-muted">Komponen tanpa temuan tidak perlu ditambahkan ke temuan audit.</p>
        )}
      </footer>
    </aside>
  );
}
