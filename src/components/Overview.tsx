import type { Summary } from "../lib/stats";

function Stat({ label, value, tone, hint }: { label: string; value: number; tone?: "gap" | "db"; hint: string }) {
  const color = tone === "gap" ? "text-alert" : tone === "db" ? "text-[#7e22ce]" : "text-ink";
  return (
    <div className="min-w-0 rounded-xl border border-line bg-canvas/60 px-4 py-3">
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className={`mt-0.5 text-2xl font-bold tabular-nums ${color}`}>{value.toLocaleString("id-ID")}</dd>
      <p className="mt-0.5 truncate text-xs text-faint">{hint}</p>
    </div>
  );
}

interface OverviewProps {
  summary: Summary | null;
  projectName: string | null;
}

export default function Overview({ summary, projectName }: OverviewProps) {
  return (
    <section className="px-6 pt-6 pb-5">
      <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">Ringkasan risiko audit</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">{projectName ?? "Belum ada proyek"}</h1>
            {summary ? (
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
                <strong className="font-semibold text-ink">{summary.controlGaps} control gap</strong> ditemukan dari{" "}
                {summary.totalNodes} komponen yang dipetakan.
                {summary.worstLayer && (
                  <>
                    {" "}Paling banyak di lapisan <strong className="font-semibold text-ink">{summary.worstLayer.name}</strong>{" "}
                    ({summary.worstLayer.gaps}).
                  </>
                )}
              </p>
            ) : (
              <p className="mt-1.5 text-sm text-muted">Pilih folder proyek Laravel untuk memulai analisis.</p>
            )}
          </div>

          <dl className="grid grid-cols-3 gap-3 xl:min-w-[520px]">
            <Stat label="Total file PHP" value={summary?.totalFiles ?? 0} hint="dipindai" />
            <Stat label="Titik mutasi DB" value={summary?.dbMutations ?? 0} tone="db" hint="tulis ke database" />
            <Stat label="Control gap" value={summary?.controlGaps ?? 0} tone="gap" hint="perlu perbaikan" />
          </dl>
        </div>
      </div>
    </section>
  );
}
