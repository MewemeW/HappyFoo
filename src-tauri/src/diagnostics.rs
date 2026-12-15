//! System diagnostics returned by the `system_info` Tauri command.

use serde::Serialize;
use tauri::AppHandle;

#[cfg(target_os = "macos")]
use crate::platform_macos as platform;
#[cfg(target_os = "windows")]
use crate::platform_windows as platform;
#[cfg(not(any(target_os = "macos", target_os = "windows")))]
use crate::platform_other as platform;

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct DisplayInfo {
    pub width: u32,
    pub height: u32,
    pub scale: f64,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SystemInfo {
    pub version: String,
    pub os: String,
    pub os_version: String,
    pub arch: String,
    pub displays: Vec<DisplayInfo>,
    pub data_dir: String,
}

pub fn collect(app: &AppHandle, data_dir: String) -> Result<SystemInfo, String> {
    let monitors = app.available_monitors().map_err(|e| e.to_string())?;
    let displays = monitors
        .into_iter()
        .map(|m| {
            let size = m.size();
            DisplayInfo { width: size.width, height: size.height, scale: m.scale_factor() }
        })
        .collect();

    Ok(SystemInfo {
        version: app.package_info().version.to_string(),
        os: std::env::consts::OS.to_string(),
        os_version: platform::os_version(),
        arch: std::env::consts::ARCH.to_string(),
        displays,
        data_dir,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn system_info_serializes_with_exact_camel_case_keys() {
        let info = SystemInfo {
            version: "0.1.0".to_string(),
            os: "macos".to_string(),
            os_version: "15.1.1".to_string(),
            arch: "aarch64".to_string(),
            displays: vec![DisplayInfo { width: 2880, height: 1800, scale: 2.0 }],
            data_dir: "/Users/test/Library/Application Support/HappyFoo".to_string(),
        };
        let json = serde_json::to_string(&info).unwrap();
        assert!(json.contains(r#""version":"0.1.0""#));
        assert!(json.contains(r#""os":"macos""#));
        assert!(json.contains(r#""osVersion":"15.1.1""#));
        assert!(json.contains(r#""arch":"aarch64""#));
        assert!(json.contains(r#""displays":[{"width":2880,"height":1800,"scale":2.0}]"#));
        assert!(json.contains(r#""dataDir":"/Users/test/Library/Application Support/HappyFoo""#));
    }
}
