//! HappyFoo desktop shell: one transparent, always-on-top window over the whole work area.
//! The mouse falls through it except where the page says something is (the pet, a bubble, a panel):
//! a watcher thread reports the cursor position, the page checks what is under it and switches
//! click-through on or off. The same thread reports system idle time, lock/fullscreen/meeting
//! state changes, and unlock/sleep wake events.

mod autostart;
mod diagnostics;
mod external;
mod notify;
#[cfg(target_os = "macos")]
mod platform_macos;
#[cfg(not(any(target_os = "macos", target_os = "windows")))]
mod platform_other;
#[cfg(target_os = "windows")]
mod platform_windows;
mod system;

use serde::Serialize;
use std::{
    fs,
    path::PathBuf,
    process::Command,
    sync::{
        atomic::{AtomicU64, Ordering},
        Arc, Mutex,
    },
    thread,
    time::{Duration, Instant, SystemTime},
};
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

// ---------- data file: ~/Library/Application Support/HappyFoo/data.json, %APPDATA%\HappyFoo\data.json ----------

fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().data_dir().map_err(|e| e.to_string())?.join("HappyFoo"))
}

#[derive(Serialize)]
struct Loaded {
    dir: String,
    json: Option<String>,
}

#[tauri::command]
fn data_load(app: AppHandle) -> Result<Loaded, String> {
    let dir = data_dir(&app)?;
    let json = fs::read_to_string(dir.join("data.json")).ok();
    Ok(Loaded { dir: dir.to_string_lossy().into_owned(), json })
}

#[tauri::command]
fn data_save(app: AppHandle, json: String) -> Result<(), String> {
    let dir = data_dir(&app)?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    // write a temp file and rename it, so a crash mid-write never leaves half a file
    let tmp = dir.join("data.json.tmp");
    fs::write(&tmp, json).map_err(|e| e.to_string())?;
    fs::rename(&tmp, dir.join("data.json")).map_err(|e| e.to_string())
}

#[tauri::command]
fn data_reveal(app: AppHandle) -> Result<(), String> {
    let dir = data_dir(&app)?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    #[cfg(target_os = "macos")]
    let opener = "open";
    #[cfg(target_os = "windows")]
    let opener = "explorer";
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    let opener = "xdg-open";
    Command::new(opener).arg(&dir).spawn().map_err(|e| e.to_string())?;
    Ok(())
}

// ---------- native notifications & system diagnostics ----------

#[tauri::command]
async fn send_notification(title: String, body: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || notify::send(&title, &body))
        .await
        .map_err(|e| format!("notification task failed: {e}"))?
}

#[tauri::command]
fn system_info(app: AppHandle) -> Result<diagnostics::SystemInfo, String> {
    let dir = data_dir(&app)?.to_string_lossy().into_owned();
    diagnostics::collect(&app, dir)
}

#[tauri::command]
async fn get_autostart() -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(autostart::is_enabled)
        .await
        .map_err(|e| format!("autostart query task failed: {e}"))?
}

#[tauri::command]
async fn set_autostart(enabled: bool) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || autostart::set_enabled(enabled))
        .await
        .map_err(|e| format!("autostart update task failed: {e}"))?
}

#[tauri::command]
async fn open_external(url: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || external::open_url(&url))
        .await
        .map_err(|e| format!("open external task failed: {e}"))?
}

fn compile_time_updater_pubkey() -> Option<&'static str> {
    option_env!("TAURI_SIGNING_PUBLIC_KEY")
        .map(str::trim)
        .filter(|s| !s.is_empty())
}

fn has_updater_pubkey(app: &AppHandle) -> bool {
    if compile_time_updater_pubkey().is_some() {
        return true;
    }
    app.config()
        .plugins
        .0
        .get("updater")
        .and_then(|v| v.get("pubkey"))
        .and_then(|v| v.as_str())
        .map(str::trim)
        .is_some_and(|s| !s.is_empty())
}

/// Reports whether this build has a signing public key configured for in-app updates.
#[tauri::command]
fn updater_ready(app: AppHandle) -> bool {
    has_updater_pubkey(&app)
}

// ---------- window ----------

#[tauri::command]
fn set_click_through(window: WebviewWindow, through: bool) -> Result<(), String> {
    window.set_ignore_cursor_events(through).map_err(|e| e.to_string())
}

#[tauri::command]
fn quit(app: AppHandle) {
    app.exit(0);
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct WorkAreaRect {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
}

impl WorkAreaRect {
    fn near(self, other: Self, tol: u32) -> bool {
        self.x.abs_diff(other.x) <= tol
            && self.y.abs_diff(other.y) <= tol
            && self.width.abs_diff(other.width) <= tol
            && self.height.abs_diff(other.height) <= tol
    }
}

/// Decides whether the overlay window should be repositioned/resized to `target`.
/// Re-syncs when the primary monitor's work area changed (e.g. external displays plugged/unplugged
/// or resolution/Dock changed), or when the OS moved the window away from `target` by > 2 px.
fn should_resync_work_area(
    last_target: Option<WorkAreaRect>,
    current_window: Option<WorkAreaRect>,
    target: WorkAreaRect,
) -> bool {
    if last_target != Some(target) {
        return true;
    }
    match current_window {
        Some(cur) => !cur.near(target, 2),
        None => false,
    }
}

/// Cover the primary screen's work area (minus menu bar/Dock on macOS or taskbar on Windows),
/// updating position and size only when the work area changed or the window drifted off-area.
fn sync_work_area(
    win: &WebviewWindow,
    last_area: &Mutex<Option<WorkAreaRect>>,
) -> tauri::Result<bool> {
    let Some(m) = win.primary_monitor()? else {
        return Ok(false);
    };
    let area = m.work_area();
    let target = WorkAreaRect {
        x: area.position.x,
        y: area.position.y,
        width: area.size.width,
        height: area.size.height,
    };
    let current = match (win.outer_position(), win.outer_size()) {
        (Ok(p), Ok(s)) => Some(WorkAreaRect { x: p.x, y: p.y, width: s.width, height: s.height }),
        _ => None,
    };
    let prev = *last_area.lock().unwrap_or_else(|e| e.into_inner());
    if !should_resync_work_area(prev, current, target) {
        return Ok(false);
    }
    win.set_position(area.position)?;
    win.set_size(area.size)?;
    *last_area.lock().unwrap_or_else(|e| e.into_inner()) = Some(target);
    Ok(true)
}

/// macOS: stay on every Space and float over full-screen apps too. Must run on the main thread.
#[cfg(target_os = "macos")]
fn float_everywhere(win: &WebviewWindow, order_front: bool) {
    if let Ok(ns) = win.ns_window() {
        platform_macos::apply_floating_window(ns, order_front);
    }
}

/// Re-syncs monitor work area and (on macOS) re-asserts floating Space behavior on the main thread.
fn reassert_window_on_main(win: &WebviewWindow, last_area: &Arc<Mutex<Option<WorkAreaRect>>>) {
    let win_main = win.clone();
    let area_main = Arc::clone(last_area);
    let _ = win.run_on_main_thread(move || {
        let _ = sync_work_area(&win_main, &area_main);
        #[cfg(target_os = "macos")]
        float_everywhere(&win_main, true);
    });
}

// ---------- watcher thread ----------

#[derive(Serialize, Clone, Copy, PartialEq)]
struct Cursor {
    x: f64,
    y: f64,
}

/// Every 30 ms: where the cursor is, in page coordinates (plus delayed Space-switch re-assert).
/// Every ~1 s: system idle time, lock/fullscreen/meeting state changes, wake events, and monitor work-area sync.
fn watch(
    win: WebviewWindow,
    last_area: Arc<Mutex<Option<WorkAreaRect>>>,
    reassert_gen: Arc<AtomicU64>,
) {
    thread::spawn(move || {
        let mut last: Option<Cursor> = None;
        let mut tracker = system::SystemTracker::new(SystemTime::now(), Instant::now());
        let mut tick: u32 = 0;
        let mut seen_gen = reassert_gen.load(Ordering::Relaxed);
        let mut settle_countdown: u8 = 0;
        loop {
            thread::sleep(Duration::from_millis(30));
            tick = tick.wrapping_add(1);
            let cur_gen = reassert_gen.load(Ordering::Relaxed);
            if cur_gen != seen_gen {
                seen_gen = cur_gen;
                // Follow up once ~300 ms after a macOS Space/display notification so
                // full-screen transition animations cannot leave the window hidden behind.
                settle_countdown = 10;
            } else if settle_countdown > 0 {
                settle_countdown -= 1;
                if settle_countdown == 0 {
                    reassert_window_on_main(&win, &last_area);
                }
            }
            if let (Ok(c), Ok(p), Ok(s)) = (win.cursor_position(), win.inner_position(), win.scale_factor()) {
                let now = Cursor { x: (c.x - p.x as f64) / s, y: (c.y - p.y as f64) / s };
                if last != Some(now) {
                    last = Some(now);
                    let _ = win.emit("hf-cursor", now);
                }
            }
            if tick.is_multiple_of(33) {
                let win_main = win.clone();
                let area_main = Arc::clone(&last_area);
                let _ = win.run_on_main_thread(move || {
                    let changed = sync_work_area(&win_main, &area_main).unwrap_or(false);
                    #[cfg(target_os = "macos")]
                    if changed {
                        float_everywhere(&win_main, true);
                    }
                    #[cfg(not(target_os = "macos"))]
                    let _ = changed;
                });
                let _ = win.emit("hf-idle", system::idle_seconds());
                let state = system::poll_system_state();
                let events = tracker.update(state, SystemTime::now(), Instant::now());
                if let Some(next_state) = events.state_changed {
                    let _ = win.emit("hf-system-state", next_state);
                }
                for reason in events.wakes {
                    let _ = win.emit("hf-wake", system::WakeEvent { reason });
                }
            }
        }
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut updater = tauri_plugin_updater::Builder::new();
    if let Some(pk) = compile_time_updater_pubkey() {
        updater = updater.pubkey(pk);
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(updater.build())
        .invoke_handler(tauri::generate_handler![
            data_load,
            data_save,
            data_reveal,
            set_click_through,
            quit,
            send_notification,
            system_info,
            get_autostart,
            set_autostart,
            open_external,
            updater_ready,
        ])
        .setup(|app| {
            // a pet, not a document app: no Dock icon, no app switcher entry; the paw lives in the menu bar
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);

            let win = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
                .title("HappyFoo")
                .transparent(true)
                .decorations(false)
                .shadow(false)
                .always_on_top(true)
                .visible_on_all_workspaces(true)
                .skip_taskbar(true)
                .resizable(false)
                .focused(false)
                .visible(false)
                .build()?;
            let last_area = Arc::new(Mutex::new(None));
            let reassert_gen = Arc::new(AtomicU64::new(0));
            let _ = sync_work_area(&win, &last_area)?;
            win.set_ignore_cursor_events(true)?;
            #[cfg(target_os = "macos")]
            float_everywhere(&win, false);
            win.show()?;
            #[cfg(target_os = "macos")]
            {
                float_everywhere(&win, true);
                let obs_win = win.clone();
                let obs_area = Arc::clone(&last_area);
                let obs_gen = Arc::clone(&reassert_gen);
                platform_macos::install_space_and_screen_observers(move || {
                    reassert_window_on_main(&obs_win, &obs_area);
                    obs_gen.fetch_add(1, Ordering::Relaxed);
                });
            }
            watch(win, last_area, reassert_gen);
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running HappyFoo");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn work_area_resync_detects_display_changes_and_drift_without_rounding_churn() {
        let external = WorkAreaRect { x: 0, y: 25, width: 2560, height: 1415 };
        let builtin = WorkAreaRect { x: 0, y: 38, width: 1512, height: 944 };

        // Initial sync always runs.
        assert!(should_resync_work_area(None, None, external));

        // Exact match or 1-2px Retina rounding does not churn.
        assert!(!should_resync_work_area(Some(external), Some(external), external));
        assert!(!should_resync_work_area(
            Some(external),
            Some(WorkAreaRect { x: 0, y: 26, width: 2560, height: 1414 }),
            external,
        ));

        // External monitors unplugged -> primary work area changed to built-in display.
        assert!(should_resync_work_area(Some(external), Some(external), builtin));

        // OS silently shifted the window off-area while target work area stayed the same.
        assert!(should_resync_work_area(
            Some(builtin),
            Some(WorkAreaRect { x: -1920, y: 38, width: 1512, height: 944 }),
            builtin,
        ));
    }
}
