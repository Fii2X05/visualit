pub mod addons;
pub mod analyzer;
pub mod models;

use addons::php_runner::run_php_parser;
use analyzer::classifier::build_analysis_report;
use models::uir::{AnalysisReport, ScanProgress};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::Instant;
use tauri::{AppHandle, Emitter};

#[tauri::command]
fn analyze_project(app: AppHandle, path: String) -> Result<AnalysisReport, String> {
    let start = Instant::now();

    let _ = app.emit(
        "scan-progress",
        ScanProgress {
            phase: "discovering".to_string(),
            files_done: 0,
            files_total: 0,
        },
    );

    let addon_dir = PathBuf::from("../addons/php-parser");
    let raw_data = run_php_parser(&addon_dir, &path)?;
    let total_files = raw_data.total_files;

    let _ = app.emit(
        "scan-progress",
        ScanProgress {
            phase: "linking".to_string(),
            files_done: total_files,
            files_total: total_files,
        },
    );

    let duration_ms = start.elapsed().as_millis() as u64;
    let report = build_analysis_report(raw_data, &path, duration_ms);

    let _ = app.emit(
        "scan-progress",
        ScanProgress {
            phase: "done".to_string(),
            files_done: total_files,
            files_total: total_files,
        },
    );

    Ok(report)
}

#[tauri::command(rename_all = "camelCase")]
fn read_source_range(
    project_path: String,
    file: String,
    start_line: usize,
    end_line: usize,
) -> Result<Vec<String>, String> {
    let base = Path::new(&project_path)
        .canonicalize()
        .map_err(|e| format!("Invalid project path: {}", e))?;

    let candidate = if Path::new(&file).is_absolute() {
        PathBuf::from(&file)
    } else {
        base.join(&file)
    };

    let target = candidate
        .canonicalize()
        .map_err(|e| format!("File tidak ditemukan ({}): {}", file, e))?;

    if !target.starts_with(&base) {
        return Err("Akses ditolak: file berada di luar direktori proyek.".to_string());
    }

    let content =
        fs::read_to_string(&target).map_err(|e| format!("Gagal membaca file: {}", e))?;
    let lines: Vec<String> = content.lines().map(|l| l.to_string()).collect();

    if lines.is_empty() || start_line == 0 {
        return Ok(vec![]);
    }

    let start_idx = start_line.saturating_sub(1).min(lines.len());
    let end_idx = end_line.min(lines.len());

    if start_idx >= end_idx {
        return Ok(vec![]);
    }

    Ok(lines[start_idx..end_idx].to_vec())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![analyze_project, read_source_range])
        .run(tauri::generate_context!())
        .expect("error while running VisualIT tauri application");
}