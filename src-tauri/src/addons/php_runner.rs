use crate::models::uir::AddonOutput;
use std::path::Path;
use std::process::Command;

pub fn run_php_parser(addon_dir: &Path, target_project_path: &str) -> Result<AddonOutput, String> {
    let script_path = addon_dir.join("parse.php");
    if !script_path.exists() {
        return Err(format!(
            "Script add-on PHP tidak ditemukan di: {}",
            script_path.display()
        ));
    }

    let output = Command::new("php")
        .arg(&script_path)
        .arg(target_project_path)
        .output()
        .map_err(|e| format!("Gagal menjalankan PHP CLI (pastikan PHP ada di PATH): {}", e))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("PHP Parser error: {}", stderr));
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    let parsed: AddonOutput = serde_json::from_str(&stdout)
        .map_err(|e| format!("Gagal mem-parsing JSON dari PHP add-on: {}", e))?;

    Ok(parsed)
}