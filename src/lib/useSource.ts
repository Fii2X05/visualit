import { useEffect, useState } from "react";
import { readSourceRange } from "./tauri";

export type SourceState =
  | { status: "loading" }
  | { status: "ready"; lines: string[] }
  | { status: "error"; message: string };

/** Loads a line range of a source file and re-loads when the range changes. */
export function useSourceRange(projectPath: string, file: string, startLine: number, endLine: number): SourceState {
  const [state, setState] = useState<SourceState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    readSourceRange(projectPath, file, startLine, endLine)
      .then((lines) => {
        if (!cancelled) setState({ status: "ready", lines });
      })
      .catch((error) => {
        if (!cancelled) setState({ status: "error", message: error instanceof Error ? error.message : String(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [projectPath, file, startLine, endLine]);

  return state;
}
