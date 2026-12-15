//! Fallback platform implementation for non-macOS, non-Windows targets (e.g. Linux).

#![cfg(not(any(target_os = "macos", target_os = "windows")))]

use crate::system::SystemState;
use std::fs;
use std::process::Command;

pub fn idle_seconds() -> f64 {
    0.0
}

pub fn poll_system_state() -> SystemState {
    SystemState::default()
}

pub fn send_notification(title: &str, body: &str) -> Result<(), String> {
    let output = Command::new("notify-send")
        .arg("--")
        .arg(title)
        .arg(body)
        .output()
        .map_err(|e| format!("failed to run notify-send: {e}"))?;

    if output.status.success() {
        Ok(())
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        Err(if stderr.is_empty() {
            format!("notify-send exited with {}", output.status)
        } else {
            stderr
        })
    }
}

pub fn os_version() -> String {
    if let Ok(content) = fs::read_to_string("/etc/os-release") {
        for line in content.lines() {
            if let Some(val) = line.strip_prefix("PRETTY_NAME=") {
                let cleaned = val.trim().trim_matches('"');
                if !cleaned.is_empty() {
                    return cleaned.to_string();
                }
            }
        }
    }
    if let Ok(output) = Command::new("uname").arg("-r").output() {
        if output.status.success() {
            let v = String::from_utf8_lossy(&output.stdout).trim().to_string();
            if !v.is_empty() {
                return v;
            }
        }
    }
    "unknown".to_string()
}
