use crate::models::uir::{
    AddonOutput, AnalysisReport, CallSite, EdgeKind, Finding, GapAlert, GraphEdge, GraphNode,
    LayerId, Tag,
};
use std::collections::{HashMap, HashSet};

fn infer_layer_and_kind(file: &str, class_name: &str) -> (LayerId, String) {
    let f = file.replace('\\', "/").to_lowercase();
    let c = class_name.to_lowercase();

    if f.contains("/controllers/") || c.ends_with("controller") {
        (LayerId::Coordination, "Controller".to_string())
    } else if f.contains("/middleware/") || f.contains("/requests/") || f.contains("/policies/") {
        (LayerId::Coordination, "Guard / Policy".to_string())
    } else if f.contains("/services/")
        || f.contains("/actions/")
        || f.contains("/jobs/")
        || c.ends_with("service")
    {
        (LayerId::Services, "Domain Service".to_string())
    } else if f.contains("/models/")
        || f.contains("/repositories/")
        || f.contains("database/")
        || c.ends_with("repository")
    {
        (LayerId::Persistence, "Model / Repository".to_string())
    } else if f.contains("/views/") || f.contains("/components/") || f.contains("/livewire/") {
        (LayerId::Presentation, "UI / View".to_string())
    } else {
        (LayerId::Services, "Application Class".to_string())
    }
}

fn classify_call_tag(target: &str) -> Option<Tag> {
    let t = target.to_lowercase();
    if t.contains("auth")
        || t.contains("authorize")
        || t.contains("can(")
        || t.contains("cannot(")
        || t.contains("gate::")
        || t.contains("policy")
    {
        Some(Tag::Auth)
    } else if t.contains("log::")
        || t.contains("logger")
        || t.contains("audit")
        || t.contains("activity(")
    {
        Some(Tag::Log)
    } else if t.contains("save")
        || t.contains("create")
        || t.contains("update")
        || t.contains("delete")
        || t.contains("destroy")
        || t.contains("insert")
        || t.contains("upsert")
        || t.contains("db::")
    {
        Some(Tag::DB)
    } else {
        None
    }
}

pub fn build_analysis_report(
    addon: AddonOutput,
    project_path: &str,
    duration_ms: u64,
) -> AnalysisReport {
    let mut nodes: Vec<GraphNode> = Vec::new();
    let mut method_lookup: HashMap<String, String> = HashMap::new();
    let mut class_lookup: HashMap<String, String> = HashMap::new();

    // Pass 1: Bangun node dari setiap simbol yang berhasil di-parse
    for (idx, sym) in addon.symbols.iter().enumerate() {
        if sym.parse_error.is_some() {
            continue;
        }

        let raw_class = sym
            .class
            .clone()
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| {
                sym.file
                    .split(['/', '\\'])
                    .last()
                    .unwrap_or("GlobalScope")
                    .trim_end_matches(".php")
                    .to_string()
            });

        let method_name = sym.name.clone().filter(|s| !s.is_empty());
        let id = sym.id.clone().unwrap_or_else(|| format!("node-{}", idx));

        if let Some(ref m) = method_name {
            method_lookup.insert(format!("{}::{}", raw_class, m).to_lowercase(), id.clone());
            method_lookup.insert(m.to_lowercase(), id.clone());
        }
        class_lookup
            .entry(raw_class.to_lowercase())
            .or_insert_with(|| id.clone());

        let (layer, kind) = infer_layer_and_kind(&sym.file, &raw_class);

        let mut tags_set: Vec<Tag> = Vec::new();
        let mut db_mutations = 0usize;
        let mut first_mutation_line: Option<usize> = None;

        for call in &sym.calls {
            if let Some(tag) = classify_call_tag(&call.target) {
                if tag == Tag::DB {
                    db_mutations += 1;
                    if first_mutation_line.is_none() {
                        first_mutation_line = Some(call.line);
                    }
                }
                if !tags_set.contains(&tag) {
                    tags_set.push(tag);
                }
            }
        }

        let has_auth = tags_set.contains(&Tag::Auth);
        let has_log = tags_set.contains(&Tag::Log);
        let has_control_gap = db_mutations > 0 && (!has_auth || !has_log);

        let (finding, gap_alert) = if has_control_gap {
            let missing_parts = match (has_auth, has_log) {
                (false, false) => "otorisasi (Auth/Gate) maupun pencatatan audit log",
                (false, true) => "validasi hak akses (Auth/Gate)",
                (true, false) => "pencatatan jejak audit (Audit Log)",
                _ => "",
            };
            let alert_line = first_mutation_line.unwrap_or(sym.start_line.unwrap_or(1));
            (
                Some(Finding {
                    title: format!("Mutasi data tanpa {}", missing_parts),
                    summary: format!(
                        "Terdeteksi {} operasi tulis database tanpa kontrol {} yang memadai.",
                        db_mutations, missing_parts
                    ),
                    impact: "Berisiko menyebabkan perubahan data tidak sah atau hilangnya jejak audit transaksi."
                        .to_string(),
                    fix: "Tambahkan Gate::authorize() / Policy check serta pencatatan Log::info() sebelum operasi penyimpanan."
                        .to_string(),
                }),
                Some(GapAlert {
                    line: alert_line,
                    message: format!("Operasi mutasi database tanpa {}.", missing_parts),
                }),
            )
        } else {
            (None, None)
        };

        let start_line = sym.start_line.unwrap_or(1);
        let end_line = sym.end_line.unwrap_or(start_line);

        let calls: Vec<CallSite> = sym
            .calls
            .iter()
            .map(|c| CallSite {
                line: c.line,
                expression: c.target.clone(),
                target_id: None,
                target_label: None,
            })
            .collect();

        nodes.push(GraphNode {
            id,
            class_name: raw_class,
            method: method_name,
            layer,
            kind,
            file: sym.file.clone(),
            line: start_line,
            tags: tags_set,
            db_mutations,
            has_control_gap,
            finding,
            end_line,
            calls,
            gap_alert,
            owner: "Laravel App".to_string(),
            complexity: sym.calls.len().max(1),
            changed: "Baru dipindai".to_string(),
        });
    }

    // Pass 2: Tautkan panggilan antar-node (edges)
    let mut edges: Vec<GraphEdge> = Vec::new();
    let mut seen_edges: HashSet<(String, String)> = HashSet::new();

    for i in 0..nodes.len() {
        let source_id = nodes[i].id.clone();
        for c_idx in 0..nodes[i].calls.len() {
            let expr = nodes[i].calls[c_idx].expression.clone();
            let clean = expr.trim_end_matches("()").to_lowercase();
            let target_part = clean
                .rsplit(['>', ':'])
                .next()
                .unwrap_or(&clean)
                .to_string();

            let matched_id = method_lookup
                .get(&clean)
                .or_else(|| method_lookup.get(&target_part))
                .or_else(|| {
                    clean
                        .split("::")
                        .next()
                        .and_then(|cls| class_lookup.get(cls))
                })
                .cloned();

            if let Some(tid) = matched_id {
                if tid != source_id {
                    nodes[i].calls[c_idx].target_id = Some(tid.clone());
                    if seen_edges.insert((source_id.clone(), tid.clone())) {
                        let kind = if classify_call_tag(&expr) == Some(Tag::DB) {
                            EdgeKind::Db
                        } else {
                            EdgeKind::Call
                        };
                        edges.push(GraphEdge {
                            from: source_id.clone(),
                            to: tid,
                            kind,
                        });
                    }
                }
            }
        }
    }

    AnalysisReport {
        project_path: project_path.to_string(),
        scanned_at: "Baru saja".to_string(),
        duration_ms,
        scanned_files: addon.total_files,
        nodes,
        edges,
    }
}