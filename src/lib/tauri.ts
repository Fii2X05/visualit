import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { DEMO_PROJECT_PATH, SAMPLE_REPORT } from "../data";
import { demoReadRange } from "../demo/samples";
import type { AnalysisReport, ScanProgress } from "./types";

/** True inside the Tauri window; false when the Vite dev server runs in a browser. */
export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/** Opens the native folder picker. Returns null when the user cancels. */
export async function pickProjectDirectory(): Promise<string | null> {
  if (!isTauri()) return DEMO_PROJECT_PATH;
  const { open } = await import("@tauri-apps/plugin-dialog");
  const selected = await open({ directory: true, multiple: false, title: "Pilih folder proyek Laravel" });
  return typeof selected === "string" ? selected : null;
}

/**
 * Runs the Rust analyzer. Progress arrives on the `scan-progress` event while
 * `analyze_project` is still running. Outside Tauri a simulated scan runs so the
 * UI can be developed without the backend.
 */
export async function analyzeProject(
  path: string,
  onProgress: (progress: ScanProgress) => void,
): Promise<AnalysisReport> {
  if (!isTauri()) return simulateScan(onProgress);

  const unlisten = await listen<ScanProgress>("scan-progress", (event) => onProgress(event.payload));
  try {
    return await invoke<AnalysisReport>("analyze_project", { path });
  } finally {
    unlisten();
  }
}

/**
 * Reads lines `startLine..endLine` (inclusive) of a file inside the project.
 * The Rust side (`read_source_range`) must reject paths that leave the project folder.
 */
export async function readSourceRange(
  projectPath: string,
  file: string,
  startLine: number,
  endLine: number,
): Promise<string[]> {
  if (!isTauri()) return demoReadRange(file, startLine, endLine);
  return invoke<string[]>("read_source_range", { projectPath, file, startLine, endLine });
}

function simulateScan(onProgress: (progress: ScanProgress) => void): Promise<AnalysisReport> {
  const total = SAMPLE_REPORT.scannedFiles;
  return new Promise((resolve) => {
    onProgress({ phase: "discovering", filesDone: 0, filesTotal: 0 });
    let done = 0;
    const timer = window.setInterval(() => {
      done = Math.min(total, done + Math.ceil(total / 18));
      onProgress({ phase: "parsing", filesDone: done, filesTotal: total });
      if (done >= total) {
        window.clearInterval(timer);
        onProgress({ phase: "done", filesDone: total, filesTotal: total });
        window.setTimeout(() => resolve({ ...SAMPLE_REPORT, scannedAt: new Date().toISOString() }), 300);
      }
    }, 130);
  });
}
