use serde::{Deserialize, Serialize};

// --- 1. Struct Input dari Add-on Parser (cocok dengan output parse.php) ---

#[derive(Deserialize, Debug, Clone)]
pub struct AddonOutput {
    pub parser: String,
    pub language: String,
    pub total_files: usize,
    pub symbols: Vec<ParsedSymbol>,
}

#[derive(Deserialize, Debug, Clone)]
pub struct ParsedSymbol {
    pub id: Option<String>,
    pub name: Option<String>,
    pub class: Option<String>,
    pub file: String,
    pub start_line: Option<usize>,
    pub end_line: Option<usize>,
    #[serde(default)]
    pub calls: Vec<ParsedCall>,
    pub parse_error: Option<String>,
}

#[derive(Deserialize, Debug, Clone)]
pub struct ParsedCall {
    #[serde(rename = "type")]
    pub call_type: String,
    pub target: String,
    pub line: usize,
}

// --- 2. Struct Output sesuai kontrak src/lib/types.ts (camelCase) ---

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum LayerId {
    Presentation,
    Coordination,
    Services,
    Persistence,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
pub enum Tag {
    Auth,
    Log,
    DB,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum EdgeKind {
    Call,
    Db,
}

#[derive(Serialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Finding {
    pub title: String,
    pub summary: String,
    pub impact: String,
    pub fix: String,
}

#[derive(Serialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct CallSite {
    pub line: usize,
    pub expression: String,
    pub target_id: Option<String>,
    pub target_label: Option<String>,
}

#[derive(Serialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct GapAlert {
    pub line: usize,
    pub message: String,
}

#[derive(Serialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct GraphNode {
    pub id: String,
    pub class_name: String,
    pub method: Option<String>,
    pub layer: LayerId,
    pub kind: String,
    pub file: String,
    pub line: usize,
    pub tags: Vec<Tag>,
    pub db_mutations: usize,
    pub has_control_gap: bool,
    pub finding: Option<Finding>,
    pub end_line: usize,
    pub calls: Vec<CallSite>,
    pub gap_alert: Option<GapAlert>,
    pub owner: String,
    pub complexity: usize,
    pub changed: String,
}

#[derive(Serialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct GraphEdge {
    pub from: String,
    pub to: String,
    pub kind: EdgeKind,
}

#[derive(Serialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct AnalysisReport {
    pub project_path: String,
    pub scanned_at: String,
    pub duration_ms: u64,
    pub scanned_files: usize,
    pub nodes: Vec<GraphNode>,
    pub edges: Vec<GraphEdge>,
}

#[derive(Serialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ScanProgress {
    pub phase: String,
    pub files_done: usize,
    pub files_total: usize,
}