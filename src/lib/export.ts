import { LAYER_BY_ID, LAYERS } from "../data";
import { summarize } from "./stats";
import { nodeStatus, nodeTitle, type AnalysisReport, type GraphNode } from "./types";

/** Only nodes with a control gap go into the report's findings table. */
function gapNodes(report: AnalysisReport): GraphNode[] {
  return report.nodes.filter((n) => n.hasControlGap);
}

const cell = (text: string) => text.replace(/\|/g, "\\|").replace(/\n/g, " ");
const mermaidId = (id: string) => id.replace(/[^a-zA-Z0-9_]/g, "_");
const mermaidLabel = (text: string) => text.replace(/"/g, "'");

export function buildMarkdown(report: AnalysisReport): string {
  const s = summarize(report);
  const gaps = gapNodes(report);
  const lines: string[] = [];

  lines.push(`# Laporan Audit Kode: ${report.projectPath.split(/[\\/]/).pop()}`, "");
  lines.push(`- Dibuat: ${new Date().toLocaleString("id-ID")}`);
  lines.push(`- Sumber analisis: ${report.projectPath}`);
  lines.push(`- Waktu analisis: ${report.durationMs} ms`, "");

  lines.push("## Ringkasan", "");
  lines.push("| Metrik | Nilai |", "| --- | ---: |");
  lines.push(`| Total file PHP | ${s.totalFiles} |`);
  lines.push(`| Total komponen (node) | ${s.totalNodes} |`);
  lines.push(`| Titik mutasi database | ${s.dbMutations} |`);
  lines.push(`| Control gap | ${s.controlGaps} |`, "");

  lines.push("### Per lapisan", "");
  lines.push("| Lapisan | Komponen | Control gap |", "| --- | ---: | ---: |");
  for (const layer of LAYERS) {
    const members = report.nodes.filter((n) => n.layer === layer.id);
    const layerGaps = members.filter((n) => n.hasControlGap).length;
    lines.push(`| ${layer.name} | ${members.length} | ${layerGaps} |`);
  }
  lines.push("");

  lines.push("## Control Gap", "");
  if (gaps.length === 0) {
    lines.push("Tidak ditemukan control gap.", "");
  } else {
    lines.push("| Komponen | Lokasi | Temuan | Dampak | Perbaikan |", "| --- | --- | --- | --- | --- |");
    for (const node of gaps) {
      const f = node.finding;
      lines.push(
        `| ${cell(nodeTitle(node))} | \`${node.file}:${node.line}\` | ${cell(f?.title ?? "-")} | ${cell(f?.impact ?? "-")} | ${cell(f?.fix ?? "-")} |`,
      );
    }
    lines.push("");
  }

  lines.push("## Diagram alur", "");
  lines.push("```mermaid", "flowchart TD");
  for (const layer of LAYERS) {
    const members = report.nodes.filter((n) => n.layer === layer.id);
    if (members.length === 0) continue;
    lines.push(`  subgraph ${layer.id}["${layer.name}"]`);
    for (const node of members) {
      const label = mermaidLabel(nodeTitle(node)) + (node.hasControlGap ? " ⚠" : "");
      lines.push(`    ${mermaidId(node.id)}["${label}"]`);
    }
    lines.push("  end");
  }
  for (const edge of report.edges) {
    const arrow = edge.kind === "db" ? "-.->" : "-->";
    lines.push(`  ${mermaidId(edge.from)} ${arrow} ${mermaidId(edge.to)}`);
  }
  for (const node of report.nodes.filter((n) => n.hasControlGap)) {
    lines.push(`  style ${mermaidId(node.id)} stroke:#e5484d,stroke-width:3px`);
  }
  lines.push("```", "");
  lines.push("Garis putus-putus = operasi baca/tulis database.", "");

  return lines.join("\n");
}

export function buildJson(report: AnalysisReport): string {
  const s = summarize(report);
  const payload = {
    exportedAt: new Date().toISOString(),
    project: report.projectPath,
    scannedAt: report.scannedAt,
    summary: {
      totalFiles: s.totalFiles,
      totalNodes: s.totalNodes,
      dbMutations: s.dbMutations,
      controlGaps: s.controlGaps,
    },
    controlGaps: gapNodes(report).map((node) => ({
      id: node.id,
      component: nodeTitle(node),
      layer: LAYER_BY_ID[node.layer].name,
      location: `${node.file}:${node.line}`,
      status: nodeStatus(node),
      finding: node.finding ?? null,
    })),
    nodes: report.nodes,
    edges: report.edges,
  };
  return JSON.stringify(payload, null, 2);
}

export function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
