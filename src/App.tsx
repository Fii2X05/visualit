import { useEffect, useMemo, useRef, useState } from "react";
import Sidebar, { type ProjectItem, type WorkspaceTab } from "./components/Sidebar";
import Topbar, { type ExportFormat, type ScanState } from "./components/Topbar";
import Overview from "./components/Overview";
import LayerPicker, { type LayerFilter } from "./components/LayerPicker";
import Toolbar, { type ViewMode } from "./components/Toolbar";
import FlowGraph, { type CanvasHandle, type Focus } from "./components/FlowGraph";
import NodeList from "./components/NodeList";
import Inspector from "./components/Inspector";
import { OverviewTab } from "./components/OverviewTab";
import { FindingsTab } from "./components/FindingsTab";
import { ComplianceTab } from "./components/ComplianceTab";
import { SAMPLE_REPORT } from "./data";
import { layoutGraph, type FlowDirection, type LayoutResult } from "./lib/layout";
import {
  layerStats,
  matchesQuickFilter,
  quickFilterCounts,
  summarize,
  traceSet,
  type QuickFilter,
} from "./lib/stats";
import { buildJson, buildMarkdown, downloadText } from "./lib/export";
import { analyzeProject, pickProjectDirectory } from "./lib/tauri";
import type { AnalysisReport, GraphNode } from "./lib/types";

function projectNameOf(path: string) {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path;
}

const PROJECT_COLORS = ["#7c7adf", "#2fa58a", "#d89a2b", "#e05a7a", "#3b82f6"];

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("flow");
  const [report, setReport] = useState<AnalysisReport>(SAMPLE_REPORT);
  const [projects, setProjects] = useState<ProjectItem[]>(() => [
    {
      name: projectNameOf(SAMPLE_REPORT.projectPath),
      path: SAMPLE_REPORT.projectPath,
      color: PROJECT_COLORS[0],
    },
  ]);

  const [scan, setScan] = useState<ScanState>({ phase: "done", scannedAt: SAMPLE_REPORT.scannedAt });
  const [layout, setLayout] = useState<LayoutResult | null>(null);

  const [layer, setLayer] = useState<LayerFilter>("all");
  const [quick, setQuick] = useState<QuickFilter>("all");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<ViewMode>("map");
  const [selectedId, setSelectedId] = useState<string | null>("user-controller");
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [traceOn, setTraceOn] = useState(false);
  const [focus, setFocus] = useState<Focus | null>(null);
  const [addedIds, setAddedIds] = useState<Set<string>>(() => new Set());
  const searchRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<CanvasHandle>(null);
  const [direction, setDirection] = useState<FlowDirection>("DOWN");
  const [minimapOn, setMinimapOn] = useState(false);

  // Ctrl/⌘ + K focuses search from anywhere in the window.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Recompute the graph layout whenever a new report arrives.
  useEffect(() => {
    let cancelled = false;
    setLayout(null);
    layoutGraph(report.nodes, report.edges, direction)
      .then((result) => {
        if (!cancelled) setLayout(result);
      })
      .catch((error) => {
        if (!cancelled) setScan({ phase: "error", message: `tata letak gagal (${String(error)})` });
      });
    return () => {
      cancelled = true;
    };
  }, [report, direction]);

  const summary = useMemo(() => summarize(report), [report]);
  const stats = useMemo(() => layerStats(report.nodes), [report]);
  const counts = useMemo(() => quickFilterCounts(report.nodes), [report]);
  const nodesById = useMemo(
    () => Object.fromEntries(report.nodes.map((n) => [n.id, n])) as Record<string, GraphNode>,
    [report],
  );

  const needle = query.trim().toLowerCase();
  const matches = useMemo(
    () =>
      report.nodes.filter(
        (node) =>
          (layer === "all" || node.layer === layer) &&
          matchesQuickFilter(node, quick) &&
          (needle === "" || `${node.className}::${node.method ?? ""} ${node.file}`.toLowerCase().includes(needle)),
      ),
    [report, layer, quick, needle],
  );

  const dimmedIds = useMemo(() => {
    const visible = new Set(matches.map((n) => n.id));
    return new Set(report.nodes.filter((n) => !visible.has(n.id)).map((n) => n.id));
  }, [report, matches]);

  const selected = selectedId ? nodesById[selectedId] : undefined;
  const traceIds = traceOn && selected ? traceSet(selected.id, report.edges) : null;
  const isFiltering = layer !== "all" || quick !== "all" || needle !== "";

  function selectNode(id: string | null) {
    setSelectedId(id);
    if (id === null) {
      setTraceOn(false);
    } else {
      setInspectorOpen(true);
    }
  }

  /** Selection from the list or other tabs switches to FlowGraph and pans to the node. */
  function selectFromList(id: string) {
    setActiveTab("flow");
    setSelectedId(id);
    setInspectorOpen(true);
    setFocus({ id, nonce: Date.now() });
  }

  function resetFilters() {
    setQuery("");
    setLayer("all");
    setQuick("all");
  }

  function toggleAdded(id: string) {
    setAddedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function scanDirectory(dir: string) {
    try {
      setScan({ phase: "scanning", progress: null });
      const next = await analyzeProject(dir, (progress) => setScan({ phase: "scanning", progress }));
      setReport(next);
      setProjects((prev) => {
        if (prev.some((p) => p.path === dir)) return prev;
        return [
          ...prev,
          {
            name: projectNameOf(dir),
            path: dir,
            color: PROJECT_COLORS[prev.length % PROJECT_COLORS.length],
          },
        ];
      });
      setSelectedId(null);
      setTraceOn(false);
      setInspectorOpen(false);
      setAddedIds(new Set());
      setScan({ phase: "done", scannedAt: next.scannedAt });
    } catch (error) {
      setScan({ phase: "error", message: error instanceof Error ? error.message : String(error) });
    }
  }

  async function openProject() {
    const dir = await pickProjectDirectory();
    if (!dir) return;
    await scanDirectory(dir);
  }

  function handleSelectProject(path: string) {
    if (path === SAMPLE_REPORT.projectPath) {
      setReport(SAMPLE_REPORT);
      setSelectedId("user-controller");
      setScan({ phase: "done", scannedAt: SAMPLE_REPORT.scannedAt });
      return;
    }
    void scanDirectory(path);
  }

  function exportReport(format: ExportFormat) {
    const date = new Date().toISOString().slice(0, 10);
    const base = `audit-${projectNameOf(report.projectPath)}-${date}`;
    if (format === "md") downloadText(`${base}.md`, buildMarkdown(report), "text/markdown");
    else downloadText(`${base}.json`, buildJson(report), "application/json");
  }

  const currentProjectName = projectNameOf(report.projectPath);

  return (
    <div className="flex h-dvh overflow-hidden">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        gapCount={summary.controlGaps}
        projects={projects}
        activeProjectPath={report.projectPath}
        onSelectProject={handleSelectProject}
        onAddProject={openProject}
      />

      {/* On the flow tab the panel fills the viewport on desktop, so the page itself
          no longer scrolls there; only the panel's inner areas (graph, detail card) do. */}
      <main
        className={`flex min-w-0 flex-1 flex-col overflow-y-auto ${
          activeTab === "flow" ? "xl:overflow-hidden" : ""
        }`}
      >
        <Topbar
          projectName={currentProjectName}
          scan={scan}
          canExport={summary.totalNodes > 0}
          onOpen={openProject}
          onExport={exportReport}
        />

        {activeTab === "overview" && (
          <OverviewTab
            projectName={currentProjectName}
            scannedFiles={report.scannedFiles}
            nodes={report.nodes}
            onSelectNode={selectFromList}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === "findings" && (
          <FindingsTab nodes={report.nodes} onInspectInGraph={selectFromList} />
        )}

        {activeTab === "compliance" && (
          <ComplianceTab projectName={currentProjectName} nodes={report.nodes} />
        )}

        {activeTab === "flow" && (
          <>
            <Overview summary={summary} projectName={currentProjectName} />
            <LayerPicker
              active={layer}
              onChange={setLayer}
              stats={stats}
              totalNodes={summary.totalNodes}
              totalGaps={summary.controlGaps}
            />

            <section className="mx-6 mb-6 flex min-h-140 flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm xl:min-h-0 xl:flex-1 xl:flex-row">
              <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                <Toolbar
                  ref={searchRef}
                  query={query}
                  onQuery={setQuery}
                  matchCount={matches.length}
                  totalCount={report.nodes.length}
                  quickFilter={quick}
                  onQuickFilter={setQuick}
                  counts={counts}
                  view={view}
                  onView={setView}
                  traceActive={traceOn && selected !== undefined}
                  onClearTrace={() => setTraceOn(false)}
                  showOpenDetail={!inspectorOpen && selected !== undefined}
                  onOpenDetail={() => setInspectorOpen(true)}
                  showCanvasControls={view === "map"}
                  onZoomIn={() => canvasRef.current?.zoomIn()}
                  onZoomOut={() => canvasRef.current?.zoomOut()}
                  onFit={() => canvasRef.current?.fit()}
                  minimapOn={minimapOn}
                  onToggleMinimap={() => setMinimapOn((v) => !v)}
                  direction={direction}
                  onToggleDirection={() => setDirection((d) => (d === "DOWN" ? "RIGHT" : "DOWN"))}
                />

                {view === "map" ? (
                  <FlowGraph
                    ref={canvasRef}
                    minimap={minimapOn}
                    nodes={report.nodes}
                    edges={report.edges}
                    layout={layout}
                    selectedId={selectedId}
                    focus={focus}
                    dimmedIds={dimmedIds}
                    traceIds={traceIds}
                    noMatches={isFiltering && matches.length === 0}
                    onSelect={selectNode}
                    onResetFilters={resetFilters}
                  />
                ) : (
                  <NodeList nodes={matches} selectedId={selectedId} onSelect={selectFromList} />
                )}
              </div>

              {inspectorOpen && selected && (
                <Inspector
                  key={selected.id}
                  node={selected}
                  edges={report.edges}
                  nodesById={nodesById}
                  projectPath={report.projectPath}
                  added={addedIds.has(selected.id)}
                  traceActive={traceOn}
                  onToggleTrace={() => setTraceOn((v) => !v)}
                  onToggleAdded={() => toggleAdded(selected.id)}
                  onSelect={selectFromList}
                  onClose={() => setInspectorOpen(false)}
                />
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}