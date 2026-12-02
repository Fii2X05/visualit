import { useEffect, useMemo, useRef } from "react";
import { tokenizePhp, TOKEN_CLASS } from "../lib/phpHighlight";

export interface SourceMarker {
  line: number;
  tone: "gap" | "call";
}

interface SourceViewerProps {
  startLine: number;
  lines: string[];
  markers: SourceMarker[];
  activeLine: number | null;
}

const ROW_TONE = {
  gap: "bg-[#e5484d2e] shadow-[inset_3px_0_0_#e5484d]",
  call: "bg-[#6366f124]",
} as const;

const DOT_TONE = {
  gap: "bg-[#ff6b6b]",
  call: "bg-[#818cf8]",
} as const;

export default function SourceViewer({ startLine, lines, markers, activeLine }: SourceViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const markerByLine = useMemo(() => new Map(markers.map((m) => [m.line, m.tone])), [markers]);

  useEffect(() => {
    if (activeLine === null) return;
    const row = containerRef.current?.querySelector<HTMLElement>(`[data-line="${activeLine}"]`);
    row?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [activeLine]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Kode sumber"
      className="max-h-80 overflow-auto rounded-xl bg-[#1d2231] py-2 font-mono text-[12.5px] leading-6"
    >
      {lines.map((text, index) => {
        const line = startLine + index;
        const tone = markerByLine.get(line);
        const isActive = activeLine === line;
        return (
          <div
            key={line}
            data-line={line}
            className={`flex pr-4 ${tone ? ROW_TONE[tone] : ""} ${isActive ? "outline outline-1 outline-[#f0c674]" : ""}`}
          >
            <span className="w-11 shrink-0 select-none pr-3 text-right text-slate-500 tabular-nums">{line}</span>
            <span className="flex w-3 shrink-0 items-center justify-center" aria-hidden="true">
              {tone && <span className={`h-1.5 w-1.5 rounded-full ${DOT_TONE[tone]}`} />}
            </span>
            <code className="whitespace-pre">
              {tokenizePhp(text).map((token, i) => (
                <span key={i} className={TOKEN_CLASS[token.kind]}>
                  {token.text}
                </span>
              ))}
            </code>
          </div>
        );
      })}
    </div>
  );
}
