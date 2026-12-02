import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import type { ScanProgress } from "../lib/types";
import { relativeTime } from "../lib/stats";

export type ScanState =
  | { phase: "idle" }
  | { phase: "scanning"; progress: ScanProgress | null }
  | { phase: "done"; scannedAt: string }
  | { phase: "error"; message: string };

export type ExportFormat = "md" | "json";

interface TopbarProps {
  projectName: string | null;
  scan: ScanState;
  canExport: boolean;
  onOpen: () => void;
  onExport: (format: ExportFormat) => void;
}

function ScanPill({ scan }: { scan: ScanState }) {
  if (scan.phase === "scanning") {
    const p = scan.progress;
    const total = p?.filesTotal ?? 0;
    const done = p?.filesDone ?? 0;
    const label =
      !p || p.phase === "discovering" || total === 0
        ? "Mencari file PHP…"
        : `Scanning ${done}/${total} PHP files...`;
    const percent = total > 0 ? Math.round((done / total) * 100) : 0;
    return (
      <div className="flex items-center gap-2.5 whitespace-nowrap rounded-full border border-brand/20 bg-brand-soft px-3 py-1.5" role="status" aria-live="polite">
        <Icon name="refresh" size={14} className="shrink-0 animate-spin text-brand" />
        <span className="whitespace-nowrap text-xs font-semibold text-brand tabular-nums">{label}</span>
        <span className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-white" aria-hidden="true">
          <span className="block h-full rounded-full bg-brand transition-[width] duration-200" style={{ width: `${percent}%` }} />
        </span>
      </div>
    );
  }

  if (scan.phase === "error") {
    return (
      <p className="flex max-w-md items-center gap-2 truncate text-xs text-risk" role="alert">
        <span className="h-2 w-2 shrink-0 rounded-full bg-risk" aria-hidden="true" />
        Analisis gagal: {scan.message}
      </p>
    );
  }

  if (scan.phase === "done") {
    return (
      <p className="hidden items-center gap-2 text-xs text-muted lg:flex">
        <span className="h-2 w-2 rounded-full bg-ok" aria-hidden="true" />
        Analisis {relativeTime(scan.scannedAt)}
      </p>
    );
  }

  return <p className="hidden text-xs text-muted lg:block">Belum ada proyek dianalisis</p>;
}

function ExportMenu({ disabled, onExport }: { disabled: boolean; onExport: (format: ExportFormat) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const items: { format: ExportFormat; label: string; hint: string }[] = [
    { format: "md", label: "Laporan Markdown", hint: "Temuan, tabel gap, dan diagram Mermaid" },
    { format: "json", label: "Data JSON", hint: "Seluruh node, edge, dan ringkasan" },
  ];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink shadow-sm hover:bg-canvas"
      >
        <Icon name="download" size={16} />
        Ekspor
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-20 mt-1.5 w-72 overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-lg">
          {items.map((item) => (
            <button
              key={item.format}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onExport(item.format);
              }}
              className="flex w-full flex-col items-start rounded-lg px-3 py-2 text-left hover:bg-canvas"
            >
              <span className="text-sm font-semibold">{item.label}</span>
              <span className="text-xs text-muted">{item.hint}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Topbar({ projectName, scan, canExport, onOpen, onExport }: TopbarProps) {
  const scanning = scan.phase === "scanning";

  return (
    <header
      data-tauri-drag-region
      className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-6"
    >
      <nav aria-label="Lokasi" className="flex min-w-0 items-center gap-2 text-sm text-muted">
        <span className="shrink-0">Proyek</span>
        <Icon name="chevron" size={14} className="shrink-0 text-faint" />
        <strong className="truncate font-semibold text-ink">{projectName ?? "Belum dipilih"}</strong>
      </nav>

      <div className="flex shrink-0 items-center gap-3">
        <ScanPill scan={scan} />
        <ExportMenu disabled={!canExport || scanning} onExport={onExport} />
        <button
          type="button"
          onClick={onOpen}
          disabled={scanning}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand px-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-hover"
        >
          <Icon name="folder" size={16} />
          Buka Proyek
        </button>
      </div>
    </header>
  );
}
