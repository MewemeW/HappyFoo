//! OS login autostart management without external crate dependencies.
//!
//! - macOS: LaunchAgent plist at `~/Library/LaunchAgents/io.github.mewemew.happyfoo.plist`
//! - Windows: `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` value `HappyFoo` via `reg.exe`
//! - Linux/other: XDG desktop entry at `$XDG_CONFIG_HOME/autostart/happyfoo.desktop`
//!   (or `~/.config/autostart/happyfoo.desktop`)

use std::fs;
use std::io::ErrorKind;
use std::path::Path;
#[cfg(not(target_os = "windows"))]
use std::path::PathBuf;

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub const LAUNCH_AGENT_LABEL: &str = "io.github.mewemew.happyfoo";
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub const LAUNCH_AGENT_FILENAME: &str = "io.github.mewemew.happyfoo.plist";
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
pub const WINDOWS_RUN_KEY: &str = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
pub const WINDOWS_RUN_VALUE: &str = "HappyFoo";
#[cfg_attr(any(target_os = "macos", target_os = "windows"), allow(dead_code))]
pub const XDG_DESKTOP_FILENAME: &str = "happyfoo.desktop";

/// Escapes XML special characters for safe embedding in plist text nodes.
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub fn xml_escape(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for ch in input.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&apos;"),
            _ => out.push(ch),
        }
    }
    out
}

/// Renders a macOS LaunchAgent property list with XML-escaped label and executable path.
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub fn render_launch_agent_plist(label: &str, exe_path: &str) -> Result<String, String> {
    if label.trim().is_empty() || label.contains('\0') {
        return Err("LaunchAgent label must be non-empty and contain no NUL bytes".to_string());
    }
    if exe_path.trim().is_empty() || exe_path.contains('\0') {
        return Err("executable path must be non-empty and contain no NUL bytes".to_string());
    }
    let escaped_label = xml_escape(label);
    let escaped_exe = xml_escape(exe_path);
    Ok(format!(
        r#"<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>Label</key>
	<string>{escaped_label}</string>
	<key>ProgramArguments</key>
	<array>
		<string>{escaped_exe}</string>
	</array>
	<key>RunAtLoad</key>
	<true/>
	<key>KeepAlive</key>
	<false/>
</dict>
</plist>
"#
    ))
}

/// Formats and validates a quoted executable path for Windows `HKCU\...\Run`.
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
pub fn format_windows_run_value(exe_path: &str) -> Result<String, String> {
    let stripped = exe_path.strip_prefix(r"\\?\").unwrap_or(exe_path);
    if stripped.trim().is_empty() {
        return Err("executable path must not be empty".to_string());
    }
    if stripped.chars().any(|c| matches!(c, '\0' | '\r' | '\n' | '"')) {
        return Err("executable path contains invalid characters".to_string());
    }
    Ok(format!("\"{stripped}\""))
}

/// Renders an XDG autostart `.desktop` entry with Exec quoting per Desktop Entry Specification.
#[cfg_attr(any(target_os = "macos", target_os = "windows"), allow(dead_code))]
pub fn render_xdg_desktop_entry(exe_path: &str) -> Result<String, String> {
    if exe_path.trim().is_empty() || exe_path.chars().any(|c| matches!(c, '\0' | '\r' | '\n')) {
        return Err("executable path contains invalid characters".to_string());
    }
    let mut escaped = String::with_capacity(exe_path.len());
    for ch in exe_path.chars() {
        match ch {
            '\\' | '"' | '$' | '`' => {
                escaped.push('\\');
                escaped.push(ch);
            }
            _ => escaped.push(ch),
        }
    }
    Ok(format!(
        "[Desktop Entry]\nType=Application\nName=HappyFoo\nExec=\"{escaped}\"\nX-GNOME-Autostart-enabled=true\n"
    ))
}

/// Atomically writes `content` to `path` via a sibling temporary file and rename.
#[cfg_attr(target_os = "windows", allow(dead_code))]
fn write_atomic(path: &Path, content: &str) -> Result<(), String> {
    let parent = path
        .parent()
        .ok_or_else(|| format!("autostart path has no parent directory: {}", path.display()))?;
    fs::create_dir_all(parent).map_err(|e| format!("failed to create {}: {e}", parent.display()))?;
    let name = path
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| format!("invalid autostart file name: {}", path.display()))?;
    let tmp = parent.join(format!(".{name}.tmp.{}", std::process::id()));
    fs::write(&tmp, content)
        .map_err(|e| format!("failed to write temporary file {}: {e}", tmp.display()))?;
    if let Err(e) = fs::rename(&tmp, path) {
        let _ = fs::remove_file(&tmp);
        return Err(format!("failed to finalize {}: {e}", path.display()));
    }
    Ok(())
}

#[cfg_attr(target_os = "windows", allow(dead_code))]
fn remove_if_exists(path: &Path) -> Result<(), String> {
    match fs::remove_file(path) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(()),
        Err(e) => Err(format!("failed to remove {}: {e}", path.display())),
    }
}

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub fn is_launch_agent_enabled_in(launch_agents_dir: &Path) -> bool {
    launch_agents_dir.join(LAUNCH_AGENT_FILENAME).is_file()
}

#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub fn set_launch_agent_in(
    launch_agents_dir: &Path,
    enabled: bool,
    exe_path: &str,
) -> Result<(), String> {
    let plist_path = launch_agents_dir.join(LAUNCH_AGENT_FILENAME);
    if enabled {
        let content = render_launch_agent_plist(LAUNCH_AGENT_LABEL, exe_path)?;
        write_atomic(&plist_path, &content)
    } else {
        remove_if_exists(&plist_path)
    }
}

#[cfg_attr(any(target_os = "macos", target_os = "windows"), allow(dead_code))]
pub fn is_xdg_autostart_enabled_in(autostart_dir: &Path) -> bool {
    autostart_dir.join(XDG_DESKTOP_FILENAME).is_file()
}

#[cfg_attr(any(target_os = "macos", target_os = "windows"), allow(dead_code))]
pub fn set_xdg_autostart_in(
    autostart_dir: &Path,
    enabled: bool,
    exe_path: &str,
) -> Result<(), String> {
    let desktop_path = autostart_dir.join(XDG_DESKTOP_FILENAME);
    if enabled {
        let content = render_xdg_desktop_entry(exe_path)?;
        write_atomic(&desktop_path, &content)
    } else {
        remove_if_exists(&desktop_path)
    }
}

fn resolved_current_exe() -> Result<String, String> {
    let exe = std::env::current_exe()
        .map_err(|e| format!("failed to resolve current executable: {e}"))?;
    #[cfg(target_os = "windows")]
    let resolved = exe;
    #[cfg(not(target_os = "windows"))]
    let resolved = fs::canonicalize(&exe).unwrap_or(exe);
    resolved
        .into_os_string()
        .into_string()
        .map_err(|_| "current executable path is not valid UTF-8".to_string())
}

#[cfg(target_os = "macos")]
fn launch_agents_dir() -> Result<PathBuf, String> {
    let home = std::env::var_os("HOME")
        .filter(|v| !v.is_empty())
        .ok_or_else(|| "HOME environment variable is not set".to_string())?;
    Ok(PathBuf::from(home).join("Library").join("LaunchAgents"))
}

#[cfg(target_os = "macos")]
pub fn is_enabled() -> Result<bool, String> {
    Ok(is_launch_agent_enabled_in(&launch_agents_dir()?))
}

#[cfg(target_os = "macos")]
pub fn set_enabled(enabled: bool) -> Result<(), String> {
    let dir = launch_agents_dir()?;
    if enabled {
        let exe = resolved_current_exe()?;
        set_launch_agent_in(&dir, true, &exe)
    } else {
        set_launch_agent_in(&dir, false, "")
    }
}

#[cfg(target_os = "windows")]
pub fn is_enabled() -> Result<bool, String> {
    use std::os::windows::process::CommandExt;
    use std::process::Command;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    let output = Command::new("reg.exe")
        .args(["query", WINDOWS_RUN_KEY, "/v", WINDOWS_RUN_VALUE])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .map_err(|e| format!("failed to query autostart registry entry: {e}"))?;
    if output.status.success() {
        Ok(true)
    } else if output.status.code() == Some(1) {
        Ok(false)
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        Err(if stderr.is_empty() {
            format!("reg.exe query exited with {}", output.status)
        } else {
            stderr
        })
    }
}

#[cfg(target_os = "windows")]
pub fn set_enabled(enabled: bool) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    use std::process::Command;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    if enabled {
        let exe = resolved_current_exe()?;
        let value = format_windows_run_value(&exe)?;
        let output = Command::new("reg.exe")
            .args([
                "add",
                WINDOWS_RUN_KEY,
                "/v",
                WINDOWS_RUN_VALUE,
                "/t",
                "REG_SZ",
                "/d",
                &value,
                "/f",
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map_err(|e| format!("failed to enable autostart: {e}"))?;
        if output.status.success() {
            Ok(())
        } else {
            let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
            Err(if stderr.is_empty() {
                format!("reg.exe add exited with {}", output.status)
            } else {
                stderr
            })
        }
    } else {
        if !is_enabled()? {
            return Ok(());
        }
        let output = Command::new("reg.exe")
            .args(["delete", WINDOWS_RUN_KEY, "/v", WINDOWS_RUN_VALUE, "/f"])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map_err(|e| format!("failed to disable autostart: {e}"))?;
        if output.status.success() || output.status.code() == Some(1) {
            Ok(())
        } else {
            let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
            Err(if stderr.is_empty() {
                format!("reg.exe delete exited with {}", output.status)
            } else {
                stderr
            })
        }
    }
}

#[cfg(not(any(target_os = "macos", target_os = "windows")))]
fn xdg_autostart_dir() -> Result<PathBuf, String> {
    if let Some(cfg) = std::env::var_os("XDG_CONFIG_HOME").filter(|v| !v.is_empty()) {
        return Ok(PathBuf::from(cfg).join("autostart"));
    }
    let home = std::env::var_os("HOME")
        .filter(|v| !v.is_empty())
        .ok_or_else(|| "HOME environment variable is not set".to_string())?;
    Ok(PathBuf::from(home).join(".config").join("autostart"))
}

#[cfg(not(any(target_os = "macos", target_os = "windows")))]
pub fn is_enabled() -> Result<bool, String> {
    Ok(is_xdg_autostart_enabled_in(&xdg_autostart_dir()?))
}

#[cfg(not(any(target_os = "macos", target_os = "windows")))]
pub fn set_enabled(enabled: bool) -> Result<(), String> {
    let dir = xdg_autostart_dir()?;
    if enabled {
        let exe = resolved_current_exe()?;
        set_xdg_autostart_in(&dir, true, &exe)
    } else {
        set_xdg_autostart_in(&dir, false, "")
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn unique_temp_dir(tag: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        std::env::temp_dir().join(format!("happyfoo-autostart-{tag}-{}-{nanos}", std::process::id()))
    }

    #[test]
    fn xml_escape_escapes_all_five_entities() {
        assert_eq!(
            xml_escape(r#"/Apps/A&B/<Happy> "Foo" 'Pet'"#),
            "/Apps/A&amp;B/&lt;Happy&gt; &quot;Foo&quot; &apos;Pet&apos;"
        );
    }

    #[test]
    fn render_plist_escapes_executable_path_and_sets_expected_keys() {
        let exe = r#"/Users/a&b/Apps/Happy<Foo> "1"'s/HappyFoo.app/Contents/MacOS/happyfoo"#;
        let plist = render_launch_agent_plist(LAUNCH_AGENT_LABEL, exe).unwrap();
        assert!(plist.contains("<key>Label</key>"));
        assert!(plist.contains("<string>io.github.mewemew.happyfoo</string>"));
        assert!(plist.contains("<key>ProgramArguments</key>"));
        assert!(plist.contains(
            "<string>/Users/a&amp;b/Apps/Happy&lt;Foo&gt; &quot;1&quot;&apos;s/HappyFoo.app/Contents/MacOS/happyfoo</string>"
        ));
        assert!(plist.contains("<key>RunAtLoad</key>\n\t<true/>"));
        assert!(plist.contains("<key>KeepAlive</key>\n\t<false/>"));

        assert!(render_launch_agent_plist("", exe).is_err());
        assert!(render_launch_agent_plist(LAUNCH_AGENT_LABEL, "bad\0path").is_err());
    }

    #[test]
    fn launch_agent_round_trip_enable_get_disable_in_temp_dir() {
        let dir = unique_temp_dir("macos");
        let launch_dir = dir.join("Library").join("LaunchAgents");

        // Initially disabled; disabling when absent is idempotent.
        assert!(!is_launch_agent_enabled_in(&launch_dir));
        set_launch_agent_in(&launch_dir, false, "").unwrap();

        // Enable creates parent directory and plist atomically with escaped path.
        let exe = "/Applications/Happy & Foo.app/Contents/MacOS/happyfoo";
        set_launch_agent_in(&launch_dir, true, exe).unwrap();
        assert!(is_launch_agent_enabled_in(&launch_dir));

        let plist_path = launch_dir.join(LAUNCH_AGENT_FILENAME);
        let content = fs::read_to_string(&plist_path).unwrap();
        assert!(content.contains("<string>io.github.mewemew.happyfoo</string>"));
        assert!(content.contains("<string>/Applications/Happy &amp; Foo.app/Contents/MacOS/happyfoo</string>"));
        #[cfg(target_os = "macos")]
        {
            let lint = std::process::Command::new("/usr/bin/plutil")
                .args(["-lint", "-s"])
                .arg(&plist_path)
                .status()
                .expect("plutil should run on macOS");
            assert!(lint.success(), "generated LaunchAgent plist failed plutil -lint");
        }
        // Temp file must not be left behind.
        let entries: Vec<_> = fs::read_dir(&launch_dir)
            .unwrap()
            .filter_map(Result::ok)
            .collect();
        assert_eq!(entries.len(), 1);

        // Disable removes the plist cleanly; second disable is a no-op.
        set_launch_agent_in(&launch_dir, false, "").unwrap();
        assert!(!is_launch_agent_enabled_in(&launch_dir));
        set_launch_agent_in(&launch_dir, false, "").unwrap();

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn windows_run_value_quoting_and_validation() {
        assert_eq!(
            format_windows_run_value(r"C:\Program Files\HappyFoo\happyfoo.exe").unwrap(),
            r#""C:\Program Files\HappyFoo\happyfoo.exe""#
        );
        assert_eq!(
            format_windows_run_value(r"\\?\C:\Users\me\happyfoo.exe").unwrap(),
            r#""C:\Users\me\happyfoo.exe""#
        );
        assert!(format_windows_run_value("").is_err());
        assert!(format_windows_run_value("C:\\bad\"quote.exe").is_err());
        assert!(format_windows_run_value("C:\\bad\nline.exe").is_err());
    }

    #[test]
    fn xdg_autostart_round_trip_in_temp_dir() {
        let dir = unique_temp_dir("xdg");
        let autostart_dir = dir.join("autostart");
        assert!(!is_xdg_autostart_enabled_in(&autostart_dir));

        set_xdg_autostart_in(&autostart_dir, true, r#"/opt/happy$foo/bin/happyfoo"#).unwrap();
        assert!(is_xdg_autostart_enabled_in(&autostart_dir));
        let content = fs::read_to_string(autostart_dir.join(XDG_DESKTOP_FILENAME)).unwrap();
        assert!(content.contains(r#"Exec="/opt/happy\$foo/bin/happyfoo""#));

        set_xdg_autostart_in(&autostart_dir, false, "").unwrap();
        assert!(!is_xdg_autostart_enabled_in(&autostart_dir));
        let _ = fs::remove_dir_all(&dir);
    }
}
