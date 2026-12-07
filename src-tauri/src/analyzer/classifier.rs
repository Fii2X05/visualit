use crate::models::uir::{
    AddonOutput, AnalysisReport, CallSite, EdgeKind, Finding, GapAlert, GraphEdge, GraphNode,
    LayerId, Tag,
};
use std::collections::{HashMap, HashSet};

fn infer_layer_and_kind(file: &str, class_name: &str) -> (LayerId, String) {
    let f = file.replace('\\', "/").to_lowercase();
    let c = class_name.to_lowercase();

    if f.contains("/views/") || f.contains("/components/") || f.contains("/livewire/") {
        (LayerId::Presentation, "UI / View".to_string())
    } else if f.contains("/controllers/") || c.ends_with("controller") {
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
        (LayerId::Persistence, "Eloquent Model".to_string())
    } else {
        (LayerId::Services, "Application Class".to_string())
    }
}

fn is_non_db_receiver(target_lower: &str) -> bool {
    const NON_DB_PREFIXES: &[&str] = &[
        "$cache->",
        "$session->",
        "$cookie->",
        "$request->",
        "$response->",
        "$view->",
        "$validator->",
        "$carbon->",
        "$str->",
        "$arr->",
        "cache::",
        "session::",
        "cookie::",
        "route::",
        "view::",
        "config::",
        "event::",
        "queue::",
        "bus::",
        "mail::",
        "notification::",
        "storage::",
        "file::",
        "artisan::",
        "hash::",
        "crypt::",
        "validator::",
        "carbon::",
    ];
    NON_DB_PREFIXES.iter().any(|p| target_lower.contains(p))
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
    } else if !is_non_db_receiver(&t)
        && (t.contains("->save")
            || t.contains("::create")
            || t.contains("->create")
            || t.contains("::update")
            || t.contains("->update")
            || t.contains("::delete")
            || t.contains("->delete")
            || t.contains("::destroy")
            || t.contains("->destroy")
            || t.contains("::insert")
            || t.contains("->insert")
            || t.contains("::upsert")
            || t.contains("->upsert")
            || t.contains("db::table")
            || t.contains("db::statement")
            || t.contains("db::insert")
            || t.contains("db::update")
            || t.contains("db::delete"))
    {
        Some(Tag::DB)
    } else {
        None
    }
}

fn short_name_of(fqcn: &str) -> String {
    fqcn.rsplit('\\').next().unwrap_or(fqcn).to_string()
}

fn extract_eloquent_model_target(target: &str) -> Option<(String, String)> {
    let clean = target.trim_end_matches("()");
    let (cls_part, method_part) = clean.split_once("::")?;
    let cls_lower = cls_part.to_lowercase();
    let method_lower = method_part.to_lowercase();

    let is_db_op = matches!(
        method_lower.as_str(),
        "create"
            | "update"
            | "delete"
            | "destroy"
            | "insert"
            | "upsert"
            | "updateorcreate"
            | "firstorcreate"
    );

    if !is_db_op
        || is_non_db_receiver(&cls_lower)
        || cls_lower == "db"
        || cls_lower == "self"
        || cls_lower == "static"
    {
        return None;
    }

    if cls_lower.contains("\\models\\") || cls_lower.starts_with("app\\models\\") {
        Some((cls_part.to_string(), short_name_of(cls_part)))
    } else {
        None
    }
}

struct ComponentAccumulator {
    id: String,
    fqcn: String,
    short_name: String,
    layer: LayerId,
    kind: String,
    file: String,
    start_line: usize,
    end_line: usize,
    critical_methods: Vec<String>,
    all_methods: Vec<String>,
    tags: Vec<Tag>,
    db_mutations: usize,
    calls: Vec<CallSite>,
    ungrouped_gap_methods: Vec<(String, usize, bool, bool)>,
    raw_call_targets: Vec<(String, usize)>,
}

pub fn build_analysis_report(
    addon: AddonOutput,
    project_path: &str,
    duration_ms: u64,
) -> AnalysisReport {
    // Pass 0: Kumpulkan pemetaan proteksi middleware grup rute dari AST (Routes\RouteGuardMap)
    let mut route_guarded_methods: HashMap<String, String> = HashMap::new();
    let mut route_guarded_classes: HashMap<String, String> = HashMap::new();

    for sym in &addon.symbols {
        if sym.class.as_deref() == Some("Routes\\RouteGuardMap") {
            for call in &sym.calls {
                if call.call_type == "route_guard" {
                    if let Some((endpoint, mw_label)) = call.target.split_once('|') {
                        let endpoint_lower = endpoint.to_lowercase();
                        if let Some(cls_prefix) = endpoint_lower.strip_suffix("::*") {
                            route_guarded_classes
                                .insert(cls_prefix.to_string(), mw_label.to_string());
                        } else {
                            route_guarded_methods.insert(endpoint_lower, mw_label.to_string());
                        }
                    }
                }
            }
        }
    }

    let mut components: Vec<ComponentAccumulator> = Vec::new();
    let mut comp_idx_by_fqcn: HashMap<String, usize> = HashMap::new();
    let mut comp_indices_by_short: HashMap<String, Vec<usize>> = HashMap::new();
    let mut comp_indices_by_method: HashMap<String, Vec<usize>> = HashMap::new();

    // Pass 1: Agregasi simbol metode menjadi komponen per Class
    for sym in &addon.symbols {
        if sym.parse_error.is_some() {
            continue;
        }

        let normalized_file = sym.file.replace('\\', "/").to_lowercase();
        if normalized_file.contains("/routes/") {
            continue;
        }

        let fqcn = sym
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

        let fqcn_key = fqcn.to_lowercase();
        let short_name = short_name_of(&fqcn);
        let method_name = sym
            .name
            .clone()
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| "handle".to_string());

        let start_line = sym.start_line.unwrap_or(1);
        let end_line = sym.end_line.unwrap_or(start_line);

        let comp_idx = if let Some(&existing_idx) = comp_idx_by_fqcn.get(&fqcn_key) {
            existing_idx
        } else {
            let (layer, kind) = infer_layer_and_kind(&sym.file, &fqcn);
            let new_idx = components.len();
            let id = format!(
                "comp-{}",
                fqcn_key
                    .chars()
                    .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
                    .collect::<String>()
            );

            components.push(ComponentAccumulator {
                id,
                fqcn: fqcn.clone(),
                short_name: short_name.clone(),
                layer,
                kind,
                file: sym.file.clone(),
                start_line,
                end_line,
                critical_methods: Vec::new(),
                all_methods: Vec::new(),
                tags: Vec::new(),
                db_mutations: 0,
                calls: Vec::new(),
                ungrouped_gap_methods: Vec::new(),
                raw_call_targets: Vec::new(),
            });

            comp_idx_by_fqcn.insert(fqcn_key.clone(), new_idx);
            comp_indices_by_short
                .entry(short_name.to_lowercase())
                .or_default()
                .push(new_idx);
            new_idx
        };

        comp_indices_by_method
            .entry(method_name.to_lowercase())
            .or_default()
            .push(comp_idx);

        let comp = &mut components[comp_idx];
        if start_line < comp.start_line {
            comp.start_line = start_line;
        }
        if end_line > comp.end_line {
            comp.end_line = end_line;
        }
        if !comp.all_methods.contains(&method_name) {
            comp.all_methods.push(method_name.clone());
        }

        let mut method_has_auth = false;
        let mut method_has_log = false;
        let mut method_db_count = 0usize;
        let mut first_db_line: Option<usize> = None;

        // Periksa apakah metode atau kelas ini dilindungi oleh grup middleware rute AST
        let full_method_key = format!("{}::{}", fqcn_key, method_name.to_lowercase());
        if let Some(mw_label) = route_guarded_methods
            .get(&full_method_key)
            .or_else(|| route_guarded_classes.get(&fqcn_key))
        {
            method_has_auth = true;
            if !comp.tags.contains(&Tag::Auth) {
                comp.tags.push(Tag::Auth);
            }
            comp.calls.push(CallSite {
                line: start_line,
                expression: format!("{}() ← Route middleware [{}]", method_name, mw_label),
                target_id: None,
                target_label: None,
            });
        }

        for call in &sym.calls {
            if let Some(tag) = classify_call_tag(&call.target) {
                if tag == Tag::Auth {
                    method_has_auth = true;
                } else if tag == Tag::Log {
                    method_has_log = true;
                } else if tag == Tag::DB {
                    method_db_count += 1;
                    comp.db_mutations += 1;
                    if first_db_line.is_none() {
                        first_db_line = Some(call.line);
                    }
                }
                if !comp.tags.contains(&tag) {
                    comp.tags.push(tag);
                }
            }

            comp.calls.push(CallSite {
                line: call.line,
                expression: format!("{}() → {}", method_name, call.target),
                target_id: None,
                target_label: None,
            });
            comp.raw_call_targets.push((call.target.clone(), call.line));
        }

        if method_db_count > 0 || method_has_auth || method_has_log {
            if !comp.critical_methods.contains(&method_name) {
                comp.critical_methods.push(method_name.clone());
            }
        }

        if method_db_count > 0 && (!method_has_auth || !method_has_log) {
            comp.ungrouped_gap_methods.push((
                method_name,
                first_db_line.unwrap_or(start_line),
                method_has_auth,
                method_has_log,
            ));
        }
    }

    // Pass 1b: Sintesis simpul Eloquent Model pada lapisan Persistence
    let mut synthesized_models: Vec<(String, String)> = Vec::new();
    for comp in &components {
        for (target, _) in &comp.raw_call_targets {
            if let Some((model_fqcn, model_short)) = extract_eloquent_model_target(target) {
                if !comp_idx_by_fqcn.contains_key(&model_fqcn.to_lowercase()) {
                    synthesized_models.push((model_fqcn, model_short));
                }
            }
        }
    }

    for (model_fqcn, model_short) in synthesized_models {
        let fqcn_key = model_fqcn.to_lowercase();
        if comp_idx_by_fqcn.contains_key(&fqcn_key) {
            continue;
        }
        let new_idx = components.len();
        let id = format!(
            "comp-{}",
            fqcn_key
                .chars()
                .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
                .collect::<String>()
        );
        let guessed_file = format!("{}.php", model_fqcn.replace('\\', "/"));
        components.push(ComponentAccumulator {
            id,
            fqcn: model_fqcn,
            short_name: model_short.clone(),
            layer: LayerId::Persistence,
            kind: "Eloquent Model".to_string(),
            file: guessed_file,
            start_line: 1,
            end_line: 1,
            critical_methods: vec!["Eloquent Model".to_string()],
            all_methods: vec!["Eloquent Model".to_string()],
            tags: vec![Tag::DB],
            db_mutations: 1,
            calls: Vec::new(),
            ungrouped_gap_methods: Vec::new(),
            raw_call_targets: Vec::new(),
        });
        comp_idx_by_fqcn.insert(fqcn_key, new_idx);
        comp_indices_by_short
            .entry(model_short.to_lowercase())
            .or_default()
            .push(new_idx);
    }

    // Pass 2: Bangun relasi antar-komponen (edges)
    let mut edges: Vec<GraphEdge> = Vec::new();
    let mut seen_edges: HashSet<(String, String)> = HashSet::new();

    for i in 0..components.len() {
        let source_id = components[i].id.clone();
        let raw_targets = components[i].raw_call_targets.clone();

        for (c_idx, (expr, _)) in raw_targets.iter().enumerate() {
            let clean = expr.trim_end_matches("()").to_lowercase();
            let target_comp_idx = if let Some((cls_part, _)) = clean.split_once("::") {
                if let Some(&idx) = comp_idx_by_fqcn.get(cls_part) {
                    Some(idx)
                } else {
                    let short_cls = cls_part.rsplit('\\').next().unwrap_or(cls_part);
                    comp_indices_by_short
                        .get(short_cls)
                        .filter(|list| list.len() == 1)
                        .map(|list| list[0])
                }
            } else {
                let method_part = clean.rsplit("->").next().unwrap_or(&clean);
                comp_indices_by_method
                    .get(method_part)
                    .filter(|list| {
                        let unique_comps: HashSet<usize> = list.iter().copied().collect();
                        unique_comps.len() == 1
                    })
                    .map(|list| list[0])
            };

            if let Some(t_idx) = target_comp_idx {
                if t_idx != i {
                    let target_id = components[t_idx].id.clone();
                    let target_label = components[t_idx].short_name.clone();
                    if c_idx < components[i].calls.len() {
                        components[i].calls[c_idx].target_id = Some(target_id.clone());
                        components[i].calls[c_idx].target_label = Some(target_label);
                    }

                    if seen_edges.insert((source_id.clone(), target_id.clone())) {
                        let kind = if classify_call_tag(expr) == Some(Tag::DB)
                            || components[t_idx].layer == LayerId::Persistence
                        {
                            EdgeKind::Db
                        } else {
                            EdgeKind::Call
                        };
                        edges.push(GraphEdge {
                            from: source_id.clone(),
                            to: target_id,
                            kind,
                        });
                    }
                }
            }
        }
    }

    // Pass 3: Propagasi konteks otorisasi dari hulu ke hilir
    let idx_by_id: HashMap<String, usize> = components
        .iter()
        .enumerate()
        .map(|(i, c)| (c.id.clone(), i))
        .collect();

    let mut inherited_auth: Vec<bool> = components
        .iter()
        .map(|c| c.tags.contains(&Tag::Auth))
        .collect();

    let mut changed = true;
    while changed {
        changed = false;
        for edge in &edges {
            if let (Some(&from_i), Some(&to_i)) = (idx_by_id.get(&edge.from), idx_by_id.get(&edge.to))
            {
                if inherited_auth[from_i] && !inherited_auth[to_i] {
                    inherited_auth[to_i] = true;
                    changed = true;
                }
            }
        }
    }

    // Pass 4: Susun GraphNode final
    let mut nodes: Vec<GraphNode> = Vec::new();
    for (idx, comp) in components.into_iter().enumerate() {
        let comp_has_auth = inherited_auth[idx];
        let comp_has_log = comp.tags.contains(&Tag::Log);

        let effective_gaps: Vec<&(String, usize, bool, bool)> = comp
            .ungrouped_gap_methods
            .iter()
            .filter(|(_, _, m_auth, m_log)| {
                let eff_auth = *m_auth || comp_has_auth;
                let eff_log = *m_log || comp_has_log;
                !eff_auth || !eff_log
            })
            .collect();

        let has_control_gap =
            comp.layer != LayerId::Persistence && comp.db_mutations > 0 && !effective_gaps.is_empty();

        let (finding, gap_alert) = if has_control_gap {
            let missing_parts = match (comp_has_auth, comp_has_log) {
                (false, false) => "otorisasi (Auth/Policy) maupun pencatatan audit log",
                (false, true) => "validasi hak akses (Auth/Policy)",
                (true, false) => "pencatatan jejak audit (Audit Log)",
                _ => "kontrol otorisasi/audit lengkap",
            };

            let affected_list: Vec<String> = effective_gaps
                .iter()
                .map(|(m, line, _, _)| format!("{}() (baris {})", m, line))
                .collect();

            let first_line = effective_gaps[0].1;

            (
                Some(Finding {
                    title: format!("Mutasi data tanpa {}", missing_parts),
                    summary: format!(
                        "Komponen {} memiliki {} operasi mutasi database tanpa {} pada: {}.",
                        comp.short_name,
                        comp.db_mutations,
                        missing_parts,
                        affected_list.join(", ")
                    ),
                    impact:
                        "Berisiko menyebabkan perubahan data tidak sah atau hilangnya jejak audit transaksi."
                            .to_string(),
                    fix: "Tambahkan pemeriksaan Gate::authorize() / FormRequest serta pencatatan Log::info() sebelum operasi mutasi."
                        .to_string(),
                }),
                Some(GapAlert {
                    line: first_line,
                    message: format!(
                        "Mutasi DB tanpa {} pada {}.",
                        missing_parts,
                        affected_list.join(", ")
                    ),
                }),
            )
        } else {
            (None, None)
        };

        let display_methods = if !comp.critical_methods.is_empty() {
            &comp.critical_methods
        } else {
            &comp.all_methods
        };

        let method_subtitle = if display_methods.is_empty() {
            None
        } else if display_methods.len() == 1 {
            let m = &display_methods[0];
            if m == "Eloquent Model" {
                Some(m.clone())
            } else {
                Some(format!("{}()", m))
            }
        } else if display_methods.len() == 2 {
            Some(format!("{}(), {}()", display_methods[0], display_methods[1]))
        } else {
            Some(format!(
                "{}(), {}() (+{})",
                display_methods[0],
                display_methods[1],
                display_methods.len() - 2
            ))
        };

        nodes.push(GraphNode {
            id: comp.id,
            class_name: comp.short_name,
            method: method_subtitle,
            layer: comp.layer,
            kind: comp.kind,
            file: comp.file,
            line: comp.start_line,
            tags: comp.tags,
            db_mutations: comp.db_mutations,
            has_control_gap,
            finding,
            end_line: comp.end_line,
            calls: comp.calls,
            gap_alert,
            owner: comp.fqcn,
            complexity: comp.all_methods.len().max(1),
            changed: "Baru dipindai".to_string(),
        });
    }

    // Pass 5: Pertahankan hanya komponen kritis audit
    let critical_ids: HashSet<String> = nodes
        .iter()
        .filter(|n| n.has_control_gap || n.db_mutations > 0 || !n.tags.is_empty())
        .map(|n| n.id.clone())
        .collect();

    if !critical_ids.is_empty() {
        let mut keep_ids = critical_ids.clone();
        for edge in &edges {
            if critical_ids.contains(&edge.from) || critical_ids.contains(&edge.to) {
                keep_ids.insert(edge.from.clone());
                keep_ids.insert(edge.to.clone());
            }
        }

        nodes.retain(|n| keep_ids.contains(&n.id));
        edges.retain(|e| keep_ids.contains(&e.from) && keep_ids.contains(&e.to));
    }

    // Pass 6: Transitive Edge Reduction (pangkas A -> C jika sudah ada jalur A -> B -> C)
    let mut adj: HashMap<String, Vec<String>> = HashMap::new();
    for edge in &edges {
        adj.entry(edge.from.clone()).or_default().push(edge.to.clone());
    }

    let mut transitive_edges: HashSet<(String, String)> = HashSet::new();
    for edge in &edges {
        let mut stack: Vec<String> = adj
            .get(&edge.from)
            .cloned()
            .unwrap_or_default()
            .into_iter()
            .filter(|next| next != &edge.to)
            .collect();
        let mut visited: HashSet<String> = HashSet::new();

        while let Some(curr) = stack.pop() {
            if !visited.insert(curr.clone()) {
                continue;
            }
            if curr == edge.to {
                transitive_edges.insert((edge.from.clone(), edge.to.clone()));
                break;
            }
            if let Some(neighbors) = adj.get(&curr) {
                for n in neighbors {
                    if !visited.contains(n) {
                        stack.push(n.clone());
                    }
                }
            }
        }
    }

    edges.retain(|e| !transitive_edges.contains(&(e.from.clone(), e.to.clone())));

    AnalysisReport {
        project_path: project_path.to_string(),
        scanned_at: "Baru saja".to_string(),
        duration_ms,
        scanned_files: addon.total_files,
        nodes,
        edges,
    }
}