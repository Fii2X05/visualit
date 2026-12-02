import { forwardRef } from "react";
import Icon, { type IconName } from "./Icon";
import type { QuickFilter } from "../lib/stats";
import type { FlowDirection } from "../lib/layout";

export type ViewMode = "map" | "list";

interface ToolbarProps {
  query: string;
  onQuery: (value: string) => void;
  matchCount: number;
  totalCount: number;
  quickFilter: QuickFilter;
  onQuickFilter: (value: QuickFilter) => void;
  counts: Record<QuickFilter, number>;
  view: ViewMode;
  onView: (view: ViewMode) => void;
  traceActive: boolean;
  onClearTrace: () => void;
  showOpenDetail: boolean;
  onOpenDetail: () => void;
  /** Canvas controls are only shown in map view. */
  showCanvasControls: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  minimapOn: boolean;
  onToggleMinimap: () => void;
  direction: FlowDirection;
  onToggleDirection: () => void;
}

function CanvasButton({
  label,
  icon,
  onClick,
  pressed,
  text,
}: {
  label: string;
  icon: IconName;
  onClick: () => void;
  pressed?: boolean;
  text?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      onClick={onClick}
      className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors ${
        pressed ? "bg-brand-soft text-brand" : "text-muted hover:bg-canvas hover:text-ink"
      }`}
    >
      <Icon name={icon} size={15} />
      {text && <span>{text}</span>}
    </button>
  );
}

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform);

const CHIPS: { id: QuickFilter; label: string; alert?: boolean }[] = [
  { id: "all", label: "Semua" },
  { id: "gap", label: "Hanya Control Gap", alert: true },
  { id: "db", label: "Hanya Mutasi Data" },
  { id: "Auth", label: "Auth" },
  { id: "Log", label: "Log" },
];

const Toolbar = forwardRef<HTMLInputElement, ToolbarProps>(function Toolbar(
  {
    query,
    onQuery,
    matchCount,
    totalCount,
    quickFilter,
    onQuickFilter,
    counts,
    view,
    onView,
    traceActive,
    onClearTrace,
    showOpenDetail,
    onOpenDetail,
    showCanvasControls,
    onZoomIn,
    onZoomOut,
    onFit,
    minimapOn,
    onToggleMinimap,
    direction,
    onToggleDirection,
  },
  ref,
) {
  return (
    <div className="border-b border-line">
      <div className="flex flex-wrap items-center gap-3 px-4 pt-3">
        <div className="relative flex min-w-0 flex-1 items-center sm:max-w-md">
          <label htmlFor="component-search" className="sr-only">
            Cari class atau method
          </label>
          <Icon name="search" size={16} className="pointer-events-none absolute left-3 text-faint" />
          <input
            id="component-search"
            ref={ref}
            type="search"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") onQuery("");
            }}
            placeholder="Cari class atau method, misalnya UserController"
            className="h-9 w-full rounded-lg border border-line bg-canvas pl-9 pr-20 text-sm text-ink placeholder:text-faint focus:border-brand focus:bg-surface focus:outline-none focus:ring-3 focus:ring-brand/15 [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button
              type="button"
              onClick={() => onQuery("")}
              aria-label="Hapus pencarian"
              className="absolute right-2 grid h-6 w-6 place-items-center rounded-md text-muted hover:bg-line"
            >
              <Icon name="x" size={14} />
            </button>
          ) : (
            <kbd className="pointer-events-none absolute right-2.5 rounded border border-line bg-surface px-1.5 py-0.5 text-xs font-medium text-faint">
              {isMac ? "⌘ K" : "Ctrl K"}
            </kbd>
          )}
        </div>

        <p className="text-sm text-muted tabular-nums" aria-live="polite">
          {matchCount === totalCount ? `${totalCount} node ditampilkan` : `${matchCount} dari ${totalCount} cocok`}
        </p>

        <div className="ml-auto flex items-center gap-2">
          {showOpenDetail && (
            <button
              type="button"
              onClick={onOpenDetail}
              className="h-9 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink hover:bg-canvas"
            >
              Buka detail
            </button>
          )}
          <div role="group" aria-label="Mode tampilan" className="flex rounded-lg border border-line bg-canvas p-0.5">
            {(
              [
                { id: "map", label: "Peta", icon: "map" },
                { id: "list", label: "Daftar", icon: "list" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={view === item.id}
                onClick={() => onView(item.id)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors ${
                  view === item.id ? "bg-surface text-brand shadow-sm" : "text-muted hover:text-ink"
                }`}
              >
                <Icon name={item.icon} size={15} />
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-4 py-3" role="group" aria-label="Filter cepat">
        {CHIPS.map((chip) => {
          const active = quickFilter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              aria-pressed={active}
              onClick={() => onQuickFilter(active && chip.id !== "all" ? "all" : chip.id)}
              className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
                active
                  ? chip.alert
                    ? "border-alert bg-alert text-white"
                    : "border-brand bg-brand text-white"
                  : "border-line bg-surface text-muted hover:border-faint hover:text-ink"
              }`}
            >
              {chip.label}
              <span className={`tabular-nums ${active ? "opacity-80" : "text-faint"}`}>{counts[chip.id]}</span>
            </button>
          );
        })}

        {traceActive && (
          <button
            type="button"
            onClick={onClearTrace}
            className="ml-auto inline-flex h-7 items-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft px-3 text-xs font-semibold text-brand hover:bg-brand/10"
          >
            <Icon name="route" size={13} />
            Trace lintas lapisan aktif
            <Icon name="x" size={12} />
            <span className="sr-only">Hentikan trace</span>
          </button>
        )}

        {showCanvasControls && (
          <div role="group" aria-label="Kontrol kanvas" className="ml-auto flex items-center gap-1 rounded-lg border border-line bg-surface p-0.5">
            <CanvasButton label="Perkecil" icon="minus" onClick={onZoomOut} />
            <CanvasButton label="Perbesar" icon="plus" onClick={onZoomIn} />
            <CanvasButton label="Muat layar" icon="target" onClick={onFit} text="Fit" />
            <span className="mx-0.5 h-5 w-px bg-line" aria-hidden="true" />
            <CanvasButton label="Tampilkan minimap" icon="minimap" onClick={onToggleMinimap} pressed={minimapOn} />
            <CanvasButton
              label={direction === "DOWN" ? "Ganti ke alur horizontal" : "Ganti ke alur vertikal"}
              icon={direction === "DOWN" ? "vertical" : "horizontal"}
              onClick={onToggleDirection}
              text={direction === "DOWN" ? "Vertikal" : "Horizontal"}
            />
          </div>
        )}
      </div>
    </div>
  );
});

export default Toolbar;
