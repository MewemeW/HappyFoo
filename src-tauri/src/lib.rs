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

/// Cover the main screen, minus the menu bar and Dock (macOS) or the taskbar (Windows).
fn cover_work_area(win: &WebviewWindow) -> tauri::Result<()> {
    if let Some(m) = win.primary_monitor()? {
        let area = m.work_area();
        win.set_position(area.position)?;
        win.set_size(area.size)?;
    }
    Ok(())
}

/// macOS: stay on every Space and float over full-screen apps too.
#[cfg(target_os = "macos")]
fn float_everywhere(win: &WebviewWindow) {
    use objc2::{msg_send, runtime::AnyObject};
    if let Ok(ns) = win.ns_window() {
        let ns = ns as *mut AnyObject;
        // canJoinAllSpaces | stationary | ignoresCycle | fullScreenAuxiliary
        let extra: usize = 1 | (1 << 4) | (1 << 6) | (1 << 8);
        unsafe {
            let cur: usize = msg_send![ns, collectionBehavior];
            let _: () = msg_send![ns, setCollectionBehavior: cur | extra];
        }
    }
}

// ---------- watcher thread ----------

#[derive(Serialize, Clone, Copy, PartialEq)]
struct Cursor {
    x: f64,
    y: f64,
}

/// Every 30 ms: where the cursor is, in page coordinates.
/// Every ~1 s: system idle time, lock/fullscreen/meeting state changes, and wake events.
fn watch(win: WebviewWindow) {
    thread::spawn(move || {
        let mut last: Option<Cursor> = None;
        let mut tracker = system::SystemTracker::new(SystemTime::now(), Instant::now());
        let mut tick: u32 = 0;
        loop {
            thread::sleep(Duration::from_millis(30));
            tick = tick.wrapping_add(1);
            if let (Ok(c), Ok(p), Ok(s)) = (win.cursor_position(), win.inner_position(), win.scale_factor()) {
                let now = Cursor { x: (c.x - p.x as f64) / s, y: (c.y - p.y as f64) / s };
                if last != Some(now) {
                    last = Some(now);
                    let _ = win.emit("hf-cursor", now);
                }
            }
            if tick.is_multiple_of(33) {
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
            cover_work_area(&win)?;
            win.set_ignore_cursor_events(true)?;
            #[cfg(target_os = "macos")]
            float_everywhere(&win);
            win.show()?;
            watch(win);
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running HappyFoo");
}
