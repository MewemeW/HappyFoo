//! Cross-platform system state tracking (lock, fullscreen, meeting, sleep/wake)
//! and pure detection helpers shared across platforms and unit tests.

use serde::Serialize;
use std::time::{Duration, Instant, SystemTime};

#[cfg(target_os = "macos")]
use crate::platform_macos as platform;
#[cfg(target_os = "windows")]
use crate::platform_windows as platform;
#[cfg(not(any(target_os = "macos", target_os = "windows")))]
use crate::platform_other as platform;

/// Wall-clock jump beyond monotonic elapsed time that indicates system sleep/wake.
pub const SLEEP_JUMP_THRESHOLD_SECS: u64 = 60;

/// Fraction of a display's full frame a window must cover to count as fullscreen.
#[cfg_attr(not(any(target_os = "macos", target_os = "windows")), allow(dead_code))]
pub const FULLSCREEN_COVERAGE_THRESHOLD: f64 = 0.98;

/// System state emitted via `hf-system-state`.
#[derive(Serialize, Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct SystemState {
    pub locked: bool,
    pub fullscreen: bool,
    pub meeting: bool,
}

/// Reason a wake event fired, serialized as `"unlock"` or `"sleep"`.
#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum WakeReason {
    Unlock,
    Sleep,
}

/// Payload emitted via `hf-wake`.
#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq)]
pub struct WakeEvent {
    pub reason: WakeReason,
}

/// Output of one `SystemTracker::update` tick.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct TrackerEvents {
    pub state_changed: Option<SystemState>,
    pub wakes: Vec<WakeReason>,
}

/// Tracks previous system state and clock deltas to emit change-only state events and wake events.
pub struct SystemTracker {
    last_state: Option<SystemState>,
    last_wall: SystemTime,
    last_mono: Instant,
}

impl SystemTracker {
    pub fn new(now_wall: SystemTime, now_mono: Instant) -> Self {
        Self { last_state: None, last_wall: now_wall, last_mono: now_mono }
    }

    pub fn update(
        &mut self,
        next: SystemState,
        now_wall: SystemTime,
        now_mono: Instant,
    ) -> TrackerEvents {
        let mut out = TrackerEvents::default();

        let wall_elapsed = now_wall.duration_since(self.last_wall).ok();
        let mono_elapsed = now_mono.saturating_duration_since(self.last_mono);
        if is_sleep_wake_jump(wall_elapsed, mono_elapsed) {
            out.wakes.push(WakeReason::Sleep);
        }

        match self.last_state {
            None => {
                // Emit once shortly after startup so frontend receives the initial snapshot.
                out.state_changed = Some(next);
            }
            Some(prev) => {
                if prev.locked && !next.locked {
                    out.wakes.push(WakeReason::Unlock);
                }
                if prev != next {
                    out.state_changed = Some(next);
                }
            }
        }

        self.last_state = Some(next);
        self.last_wall = now_wall;
        self.last_mono = now_mono;
        out
    }
}

/// Returns true when wall-clock time jumped forward relative to monotonic time by > 60 seconds.
pub fn is_sleep_wake_jump(wall_elapsed: Option<Duration>, mono_elapsed: Duration) -> bool {
    let Some(wall) = wall_elapsed else {
        return false;
    };
    wall.saturating_sub(mono_elapsed) > Duration::from_secs(SLEEP_JUMP_THRESHOLD_SECS)
}

/// Axis-aligned rectangle in screen coordinates (points on macOS, pixels on Windows).
#[cfg_attr(not(any(target_os = "macos", target_os = "windows")), allow(dead_code))]
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ScreenRect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[cfg_attr(not(any(target_os = "macos", target_os = "windows")), allow(dead_code))]
impl ScreenRect {
    pub fn area(self) -> f64 {
        if self.width <= 0.0 || self.height <= 0.0 {
            0.0
        } else {
            self.width * self.height
        }
    }

    /// Fraction of `display` covered by `self` (0.0..=1.0).
    pub fn coverage_of(self, display: ScreenRect) -> f64 {
        let display_area = display.area();
        if display_area <= 0.0 || self.width <= 0.0 || self.height <= 0.0 {
            return 0.0;
        }
        let ix0 = self.x.max(display.x);
        let iy0 = self.y.max(display.y);
        let ix1 = (self.x + self.width).min(display.x + display.width);
        let iy1 = (self.y + self.height).min(display.y + display.height);
        let iw = (ix1 - ix0).max(0.0);
        let ih = (iy1 - iy0).max(0.0);
        (iw * ih) / display_area
    }
}

/// Evaluates macOS session dictionary lock flags (`CGSSessionScreenIsLocked` and `kCGSessionOnConsoleKey`).
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub fn evaluate_session_lock(screen_locked: Option<bool>, on_console: Option<bool>) -> bool {
    screen_locked == Some(true) || on_console == Some(false)
}

/// Returns true if `window` covers >= 98% of `display`'s full frame.
#[cfg_attr(not(any(target_os = "macos", target_os = "windows")), allow(dead_code))]
pub fn is_fullscreen_rect(window: ScreenRect, display: ScreenRect) -> bool {
    window.coverage_of(display) >= FULLSCREEN_COVERAGE_THRESHOLD
}

/// Snapshot of a frontmost/foreground application.
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct AppIdentity {
    pub pid: u32,
    pub bundle_id: Option<String>,
    pub name: Option<String>,
}

/// Lightweight on-screen window snapshot used for pure fullscreen and screen-sharing detection.
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
#[derive(Clone, Debug, PartialEq)]
pub struct WindowSnapshot {
    pub owner_pid: u32,
    pub owner_name: Option<String>,
    pub layer: i32,
    pub alpha: f64,
    pub bounds: ScreenRect,
}

/// Owners that belong to macOS / Windows desktop chrome and must never trigger fullscreen detection.
#[cfg_attr(not(any(target_os = "macos", target_os = "windows")), allow(dead_code))]
pub fn is_ignored_fullscreen_owner(owner_name: &str) -> bool {
    let lower = owner_name.trim().to_ascii_lowercase();
    matches!(
        lower.as_str(),
        "finder"
            | "dock"
            | "window server"
            | "windowserver"
            | "wallpaper"
            | "wallpaperagent"
            | "wallpapervideoextension"
            | "systemuiserver"
            | "control center"
            | "controlcenter"
            | "notification center"
            | "notificationcenter"
            | "spotlight"
            | "loginwindow"
            | "coreservicesuiagent"
            | "progman"
            | "workerw"
            | "shell_traywnd"
            | "shell_secondarytraywnd"
            | "explorer"
            | "explorer.exe"
            | "searchhost.exe"
            | "shellexperiencehost.exe"
            | "startmenuexperiencehost.exe"
    )
}

/// Returns the height of a visible macOS `Window Server` menu bar (`layer == 24`)
/// anchored at the top edge of `display`, if one is currently on screen.
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn visible_menubar_height(windows: &[WindowSnapshot], display: ScreenRect) -> Option<f64> {
    let mut max_bar_h: Option<f64> = None;
    for win in windows {
        if win.layer != 24 || win.alpha <= 0.0 {
            continue;
        }
        let Some(owner) = win.owner_name.as_deref() else {
            continue;
        };
        let lower = owner.trim().to_ascii_lowercase();
        if lower != "window server" && lower != "windowserver" {
            continue;
        }
        let at_top = (win.bounds.y - display.y).abs() <= 4.0;
        let bar_height_ok = win.bounds.height >= 16.0 && win.bounds.height <= 64.0;
        let ix0 = win.bounds.x.max(display.x);
        let ix1 = (win.bounds.x + win.bounds.width).min(display.x + display.width);
        let horiz_overlap = (ix1 - ix0).max(0.0);
        if at_top && bar_height_ok && horiz_overlap >= display.width * 0.5 {
            max_bar_h = Some(max_bar_h.map_or(win.bounds.height, |h| h.max(win.bounds.height)));
        }
    }
    max_bar_h
}

/// Pure fullscreen detector operating on an on-screen window list (desktop elements excluded).
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub fn detect_fullscreen_from_windows(
    windows: &[WindowSnapshot],
    displays: &[ScreenRect],
    own_pid: u32,
    frontmost_pid: Option<u32>,
) -> bool {
    if displays.is_empty() {
        return false;
    }
    let menubars: Vec<Option<f64>> =
        displays.iter().map(|&d| visible_menubar_height(windows, d)).collect();

    for win in windows {
        if win.owner_pid == own_pid || win.alpha <= 0.0 {
            continue;
        }
        if let Some(name) = win.owner_name.as_deref() {
            if is_ignored_fullscreen_owner(name) {
                continue;
            }
        }
        // Standard & native macOS fullscreen windows live at layer 0.
        // Presentation/kiosk apps (e.g. Keynote/PowerPoint/games) may present on a higher layer
        // while frontmost; ignore negative desktop/wallpaper layers and background overlays.
        let is_eligible_layer =
            win.layer == 0 || (win.layer > 0 && frontmost_pid == Some(win.owner_pid));
        if !is_eligible_layer {
            continue;
        }
        for (&display, &bar_h) in displays.iter().zip(&menubars) {
            if !is_fullscreen_rect(win.bounds, display) {
                continue;
            }
            // On large displays (>= 1920x1200 / 2560x1440 / 4K) with auto-hidden Dock, a normal
            // maximized window sitting below a visible layer-24 menu bar can exceed 98% area.
            // Reject layer-0 windows that start cleanly beneath that display's visible menu bar.
            if win.layer == 0 {
                if let Some(h) = bar_h {
                    if win.bounds.y >= display.y + h - 2.0 {
                        continue;
                    }
                }
            }
            return true;
        }
    }
    false
}

/// Matches known meeting application bundle identifiers (macOS).
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub fn is_meeting_bundle_id(bundle_id: &str) -> bool {
    let lower = bundle_id.trim().to_ascii_lowercase();
    if lower.is_empty() {
        return false;
    }
    matches!(
        lower.as_str(),
        "com.tencent.meeting"
            | "com.tencent.wemeet"
            | "com.tencent.voov"
            | "us.zoom.xos"
            | "us.zoom.caphost"
            | "com.microsoft.teams"
            | "com.microsoft.teams2"
            | "com.cisco.webexmeetingsapp"
            | "com.cisco.webex.meetings"
            | "com.webex.meetingmanager"
            | "cisco-systems.spark"
            | "com.bytedance.lark.meetings"
            | "com.bytedance.feishu.meetings"
            | "com.feishu.meetings"
            | "com.larksuite.meetings"
    ) || lower.starts_with("com.tencent.meeting.")
        || lower.starts_with("com.tencent.wemeet.")
        || lower.starts_with("com.tencent.voov.")
        || lower.starts_with("us.zoom.xos.")
        || lower.starts_with("com.microsoft.teams.")
        || lower.starts_with("com.microsoft.teams2.")
        || lower.starts_with("com.cisco.webex")
        || lower.contains("feishu.meeting")
        || lower.contains("lark.meeting")
}

/// Matches known meeting application localized names or executable process names (macOS & Windows).
#[cfg_attr(not(any(target_os = "macos", target_os = "windows")), allow(dead_code))]
pub fn is_meeting_app_name(name: &str) -> bool {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return false;
    }
    if trimmed.contains("腾讯会议") || trimmed.contains("飞书会议") {
        return true;
    }
    let lower = trimmed.to_ascii_lowercase();
    let stem = lower.strip_suffix(".exe").unwrap_or(&lower);
    matches!(
        stem,
        "tencent meeting"
            | "tencentmeeting"
            | "wemeet"
            | "wemeetapp"
            | "voov meeting"
            | "voovmeeting"
            | "zoom"
            | "zoom.us"
            | "zoom workplace"
            | "caphost"
            | "cpthost"
            | "teams"
            | "ms-teams"
            | "msteams"
            | "microsoft teams"
            | "microsoft teams (work or school)"
            | "microsoft teams classic"
            | "webex"
            | "cisco webex"
            | "cisco webex meetings"
            | "webex meetings"
            | "ciscocollabhost"
            | "atmgr"
            | "feishu meeting"
            | "feishumeeting"
            | "lark meeting"
            | "larkmeeting"
    ) || stem.starts_with("microsoft teams")
        || stem.starts_with("cisco webex")
        || stem.starts_with("tencent meeting")
        || stem.starts_with("voov meeting")
}

/// Apps that are general collaboration suites (like Feishu/Lark) which should NOT count as a
/// meeting merely by being frontmost, but DO count if they display a screen-sharing overlay.
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
fn is_screenshare_capable_suite(owner_name: &str) -> bool {
    let trimmed = owner_name.trim();
    if trimmed.contains("飞书") {
        return true;
    }
    let lower = trimmed.to_ascii_lowercase();
    let stem = lower.strip_suffix(".exe").unwrap_or(&lower);
    matches!(stem, "feishu" | "lark" | "larksuite")
}

/// Returns true if an on-screen window looks like a non-tray floating screen-sharing overlay
/// or presenter toolbar (without ever needing Screen Recording permission or window titles).
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub fn is_screenshare_overlay_window(win: &WindowSnapshot) -> bool {
    if win.layer <= 0 || win.alpha <= 0.0 {
        return false;
    }
    let Some(owner) = win.owner_name.as_deref() else {
        return false;
    };

    // Ignore tiny menu-bar status icons (typically layer 25, top edge, narrow).
    let is_menu_bar_icon =
        win.bounds.y <= 8.0 && win.bounds.height <= 46.0 && win.bounds.width <= 140.0;
    if is_menu_bar_icon {
        return false;
    }

    if is_meeting_app_name(owner) {
        // Floating meeting toolbar (e.g. "You are screen sharing" bar) or screen border frame.
        return win.bounds.width >= 180.0 && win.bounds.height >= 24.0;
    }

    if is_screenshare_capable_suite(owner) {
        // Stricter check for Feishu/Lark so ordinary small popups do not false-positive:
        // require either a large screen-sharing border or a wide floating toolbar on a raised layer.
        let is_border_overlay = win.bounds.width >= 600.0 && win.bounds.height >= 400.0;
        let is_share_toolbar =
            win.layer >= 3 && win.bounds.width >= 260.0 && win.bounds.height >= 24.0 && win.bounds.height <= 120.0;
        return is_border_overlay || is_share_toolbar;
    }

    // macOS native Screen Sharing daemon overlay.
    let lower = owner.trim().to_ascii_lowercase();
    matches!(lower.as_str(), "screensharing" | "screensharingagent")
        && win.bounds.width >= 180.0
        && win.bounds.height >= 24.0
}

/// Pure meeting detector combining frontmost app identity and on-screen overlay windows.
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub fn detect_meeting(frontmost: Option<&AppIdentity>, windows: &[WindowSnapshot]) -> bool {
    if let Some(app) = frontmost {
        if app.bundle_id.as_deref().is_some_and(is_meeting_bundle_id) {
            return true;
        }
        if app.name.as_deref().is_some_and(is_meeting_app_name) {
            return true;
        }
    }
    windows.iter().any(is_screenshare_overlay_window)
}

/// Seconds since the last keyboard or mouse input event.
pub fn idle_seconds() -> f64 {
    platform::idle_seconds()
}

/// Polls the current OS lock, fullscreen, and meeting states.
pub fn poll_system_state() -> SystemState {
    platform::poll_system_state()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tracker_emits_initial_state_once_and_only_on_changes() {
        let t0 = SystemTime::UNIX_EPOCH + Duration::from_secs(1_700_000_000);
        let m0 = Instant::now();
        let mut tracker = SystemTracker::new(t0, m0);

        let s0 = SystemState { locked: false, fullscreen: false, meeting: false };
        let ev1 = tracker.update(s0, t0 + Duration::from_secs(1), m0 + Duration::from_secs(1));
        assert_eq!(ev1.state_changed, Some(s0));
        assert!(ev1.wakes.is_empty());

        // Same state on next tick: no event emitted.
        let ev2 = tracker.update(s0, t0 + Duration::from_secs(2), m0 + Duration::from_secs(2));
        assert_eq!(ev2.state_changed, None);
        assert!(ev2.wakes.is_empty());

        // Fullscreen turns on: state emitted, no wake.
        let s1 = SystemState { locked: false, fullscreen: true, meeting: false };
        let ev3 = tracker.update(s1, t0 + Duration::from_secs(3), m0 + Duration::from_secs(3));
        assert_eq!(ev3.state_changed, Some(s1));
        assert!(ev3.wakes.is_empty());

        // Meeting turns on: state emitted.
        let s2 = SystemState { locked: false, fullscreen: true, meeting: true };
        let ev4 = tracker.update(s2, t0 + Duration::from_secs(4), m0 + Duration::from_secs(4));
        assert_eq!(ev4.state_changed, Some(s2));
        assert!(ev4.wakes.is_empty());
    }

    #[test]
    fn tracker_emits_unlock_only_on_true_to_false_transition() {
        let t0 = SystemTime::UNIX_EPOCH + Duration::from_secs(1_700_000_000);
        let m0 = Instant::now();
        let mut tracker = SystemTracker::new(t0, m0);

        // Starting unlocked must not emit unlock.
        let unlocked = SystemState { locked: false, fullscreen: false, meeting: false };
        let ev1 = tracker.update(unlocked, t0 + Duration::from_secs(1), m0 + Duration::from_secs(1));
        assert!(ev1.wakes.is_empty());

        // Locking does not emit unlock.
        let locked = SystemState { locked: true, fullscreen: false, meeting: false };
        let ev2 = tracker.update(locked, t0 + Duration::from_secs(2), m0 + Duration::from_secs(2));
        assert_eq!(ev2.state_changed, Some(locked));
        assert!(ev2.wakes.is_empty());

        // Staying locked does not emit unlock.
        let ev3 = tracker.update(locked, t0 + Duration::from_secs(3), m0 + Duration::from_secs(3));
        assert_eq!(ev3.state_changed, None);
        assert!(ev3.wakes.is_empty());

        // Transitioning locked -> unlocked emits unlock wake and state change.
        let ev4 = tracker.update(unlocked, t0 + Duration::from_secs(4), m0 + Duration::from_secs(4));
        assert_eq!(ev4.state_changed, Some(unlocked));
        assert_eq!(ev4.wakes, vec![WakeReason::Unlock]);

        // Staying unlocked does not repeat unlock.
        let ev5 = tracker.update(unlocked, t0 + Duration::from_secs(5), m0 + Duration::from_secs(5));
        assert_eq!(ev5.state_changed, None);
        assert!(ev5.wakes.is_empty());
    }

    #[test]
    fn sleep_wake_detection_handles_threshold_and_clock_rollback() {
        // Exactly 60s jump is NOT > 60s.
        assert!(!is_sleep_wake_jump(Some(Duration::from_secs(61)), Duration::from_secs(1)));
        // 61s jump IS > 60s.
        assert!(is_sleep_wake_jump(Some(Duration::from_secs(62)), Duration::from_secs(1)));
        // Normal long running interval where wall and monotonic advance equally.
        assert!(!is_sleep_wake_jump(Some(Duration::from_secs(300)), Duration::from_secs(300)));
        // Wall clock rolled backwards (NTP correction).
        assert!(!is_sleep_wake_jump(None, Duration::from_secs(1)));
        // Monotonic slightly ahead of wall clock.
        assert!(!is_sleep_wake_jump(Some(Duration::from_millis(900)), Duration::from_secs(1)));

        // Verify via tracker when sleep and unlock happen together.
        let t0 = SystemTime::UNIX_EPOCH + Duration::from_secs(1_700_000_000);
        let m0 = Instant::now();
        let mut tracker = SystemTracker::new(t0, m0);
        let locked = SystemState { locked: true, fullscreen: false, meeting: false };
        let unlocked = SystemState { locked: false, fullscreen: false, meeting: false };
        let _ = tracker.update(locked, t0 + Duration::from_secs(1), m0 + Duration::from_secs(1));

        // 5 minutes of sleep, 1s monotonic elapsed, plus unlock.
        let ev = tracker.update(
            unlocked,
            t0 + Duration::from_secs(302),
            m0 + Duration::from_secs(2),
        );
        assert_eq!(ev.state_changed, Some(unlocked));
        assert_eq!(ev.wakes, vec![WakeReason::Sleep, WakeReason::Unlock]);
    }

    #[test]
    fn fullscreen_detection_excludes_self_and_system_chrome() {
        let display = ScreenRect { x: 0.0, y: 0.0, width: 1440.0, height: 900.0 };
        let own_pid = 4242;

        let windows = vec![
            // HappyFoo's own full-screen overlay window must be ignored.
            WindowSnapshot {
                owner_pid: own_pid,
                owner_name: Some("HappyFoo".into()),
                layer: 0,
                alpha: 1.0,
                bounds: display,
            },
            // Finder / Dock / Window Server chrome must be ignored.
            WindowSnapshot {
                owner_pid: 100,
                owner_name: Some("Finder".into()),
                layer: 0,
                alpha: 1.0,
                bounds: display,
            },
            WindowSnapshot {
                owner_pid: 101,
                owner_name: Some("Dock".into()),
                layer: 0,
                alpha: 1.0,
                bounds: display,
            },
            WindowSnapshot {
                owner_pid: 102,
                owner_name: Some("Window Server".into()),
                layer: 0,
                alpha: 1.0,
                bounds: display,
            },
            // Invisible window must be ignored.
            WindowSnapshot {
                owner_pid: 500,
                owner_name: Some("Chrome".into()),
                layer: 0,
                alpha: 0.0,
                bounds: display,
            },
            // Normal maximized window below menu bar + dock (~90% height) is not fullscreen.
            WindowSnapshot {
                owner_pid: 501,
                owner_name: Some("Code".into()),
                layer: 0,
                alpha: 1.0,
                bounds: ScreenRect { x: 0.0, y: 25.0, width: 1440.0, height: 810.0 },
            },
        ];
        assert!(!detect_fullscreen_from_windows(&windows, &[display], own_pid, Some(501)));

        // True fullscreen window at layer 0 covering 100% of the display triggers fullscreen.
        let mut with_fs = windows.clone();
        with_fs.push(WindowSnapshot {
            owner_pid: 777,
            owner_name: Some("Google Chrome".into()),
            layer: 0,
            alpha: 1.0,
            bounds: display,
        });
        assert!(detect_fullscreen_from_windows(&with_fs, &[display], own_pid, Some(777)));

        // Presentation window on a higher layer while frontmost triggers fullscreen.
        let mut with_presentation = windows.clone();
        with_presentation.push(WindowSnapshot {
            owner_pid: 888,
            owner_name: Some("Keynote".into()),
            layer: 1000,
            alpha: 1.0,
            bounds: display,
        });
        assert!(detect_fullscreen_from_windows(&with_presentation, &[display], own_pid, Some(888)));
        // Same high-layer window when NOT frontmost does not falsely trigger fullscreen.
        assert!(!detect_fullscreen_from_windows(&with_presentation, &[display], own_pid, Some(501)));
    }

    #[test]
    fn meeting_bundle_and_name_matching() {
        // Known meeting bundle IDs
        assert!(is_meeting_bundle_id("com.tencent.meeting"));
        assert!(is_meeting_bundle_id("COM.TENCENT.MEETING"));
        assert!(is_meeting_bundle_id("com.tencent.wemeet"));
        assert!(is_meeting_bundle_id("us.zoom.xos"));
        assert!(is_meeting_bundle_id("com.microsoft.teams"));
        assert!(is_meeting_bundle_id("com.microsoft.teams2"));
        assert!(is_meeting_bundle_id("com.cisco.webexmeetingsapp"));
        assert!(is_meeting_bundle_id("Cisco-Systems.Spark"));
        assert!(is_meeting_bundle_id("com.bytedance.lark.meetings"));
        assert!(is_meeting_bundle_id("com.feishu.meetings"));

        // Non-meeting bundle IDs
        assert!(!is_meeting_bundle_id("com.apple.Safari"));
        assert!(!is_meeting_bundle_id("com.microsoft.VSCode"));
        assert!(!is_meeting_bundle_id("com.electron.lark"));
        assert!(!is_meeting_bundle_id(""));

        // Known meeting localized / Windows executable names
        assert!(is_meeting_app_name("腾讯会议"));
        assert!(is_meeting_app_name("Tencent Meeting"));
        assert!(is_meeting_app_name("WeMeetApp.exe"));
        assert!(is_meeting_app_name("zoom.us"));
        assert!(is_meeting_app_name("Zoom.exe"));
        assert!(is_meeting_app_name("Microsoft Teams"));
        assert!(is_meeting_app_name("ms-teams.exe"));
        assert!(is_meeting_app_name("Webex"));
        assert!(is_meeting_app_name("CiscoCollabHost.exe"));
        assert!(is_meeting_app_name("飞书会议"));
        assert!(is_meeting_app_name("Lark Meeting"));

        // Non-meeting names must not false-positive
        assert!(!is_meeting_app_name("Finder"));
        assert!(!is_meeting_app_name("ImageZoom"));
        assert!(!is_meeting_app_name("Feishu"));
        assert!(!is_meeting_app_name("Lark"));
    }

    #[test]
    fn meeting_screenshare_overlay_detection_ignores_tray_icons() {
        let non_meeting_front = AppIdentity {
            pid: 99,
            bundle_id: Some("com.microsoft.VSCode".into()),
            name: Some("Code".into()),
        };

        // Tiny menu bar tray icon for Zoom must NOT trigger meeting mode.
        let tray_only = vec![WindowSnapshot {
            owner_pid: 200,
            owner_name: Some("zoom.us".into()),
            layer: 25,
            alpha: 1.0,
            bounds: ScreenRect { x: 1120.0, y: 0.0, width: 32.0, height: 24.0 },
        }];
        assert!(!detect_meeting(Some(&non_meeting_front), &tray_only));

        // Floating screen-share toolbar from Zoom DOES trigger meeting mode even when VS Code is frontmost.
        let zoom_share_bar = vec![WindowSnapshot {
            owner_pid: 200,
            owner_name: Some("zoom.us".into()),
            layer: 25,
            alpha: 1.0,
            bounds: ScreenRect { x: 520.0, y: 0.0, width: 380.0, height: 36.0 },
        }];
        assert!(detect_meeting(Some(&non_meeting_front), &zoom_share_bar));

        // Feishu screen-share green border overlay triggers meeting mode.
        let feishu_border = vec![WindowSnapshot {
            owner_pid: 300,
            owner_name: Some("飞书".into()),
            layer: 20,
            alpha: 1.0,
            bounds: ScreenRect { x: 0.0, y: 0.0, width: 1440.0, height: 900.0 },
        }];
        assert!(detect_meeting(Some(&non_meeting_front), &feishu_border));
    }

    #[test]
    fn session_lock_evaluation_handles_all_flag_combinations() {
        assert!(evaluate_session_lock(Some(true), Some(true)));
        assert!(evaluate_session_lock(Some(true), None));
        assert!(evaluate_session_lock(Some(false), Some(false)));
        assert!(evaluate_session_lock(None, Some(false)));
        assert!(!evaluate_session_lock(None, Some(true)));
        assert!(!evaluate_session_lock(Some(false), Some(true)));
        assert!(!evaluate_session_lock(None, None));
    }

    #[test]
    fn fullscreen_coverage_handles_boundary_and_negative_multi_monitor_coords() {
        let left_display = ScreenRect { x: -1920.0, y: 0.0, width: 1920.0, height: 1080.0 };
        let main_display = ScreenRect { x: 0.0, y: 0.0, width: 1440.0, height: 900.0 };

        // 97% height coverage is below the 98% threshold.
        let almost = ScreenRect { x: -1920.0, y: 32.0, width: 1920.0, height: 1047.0 };
        assert!(!is_fullscreen_rect(almost, left_display));

        // 98.5% height coverage on a negative-x secondary monitor counts as fullscreen.
        let full_left = ScreenRect { x: -1920.0, y: 0.0, width: 1920.0, height: 1064.0 };
        assert!(is_fullscreen_rect(full_left, left_display));
        assert!(!is_fullscreen_rect(full_left, main_display));

        let windows = vec![WindowSnapshot {
            owner_pid: 900,
            owner_name: Some("VLC".into()),
            layer: 0,
            alpha: 1.0,
            bounds: full_left,
        }];
        assert!(detect_fullscreen_from_windows(
            &windows,
            &[main_display, left_display],
            42,
            Some(100),
        ));
    }

    #[test]
    fn fullscreen_rejects_maximized_window_below_visible_menubar_on_large_display() {
        let qhd = ScreenRect { x: 0.0, y: 0.0, width: 2560.0, height: 1440.0 };
        let menubar = WindowSnapshot {
            owner_pid: 88,
            owner_name: Some("Window Server".into()),
            layer: 24,
            alpha: 1.0,
            bounds: ScreenRect { x: 0.0, y: 0.0, width: 2560.0, height: 24.0 },
        };

        // Maximized window below 24pt menu bar covers 98.33% of 2560x1440, but is NOT fullscreen.
        let maximized = WindowSnapshot {
            owner_pid: 500,
            owner_name: Some("Code".into()),
            layer: 0,
            alpha: 1.0,
            bounds: ScreenRect { x: 0.0, y: 24.0, width: 2560.0, height: 1416.0 },
        };
        assert!(!detect_fullscreen_from_windows(
            &[menubar.clone(), maximized],
            &[qhd],
            42,
            Some(500),
        ));

        // True fullscreen window covers from y=0 even if the menu bar temporarily appears on hover.
        let true_fs = WindowSnapshot {
            owner_pid: 501,
            owner_name: Some("Google Chrome".into()),
            layer: 0,
            alpha: 1.0,
            bounds: qhd,
        };
        assert!(detect_fullscreen_from_windows(
            &[menubar, true_fs.clone()],
            &[qhd],
            42,
            Some(501),
        ));
        assert!(detect_fullscreen_from_windows(&[true_fs], &[qhd], 42, Some(501)));
    }

    #[test]
    fn detect_meeting_covers_frontmost_bundle_name_and_native_screensharing() {
        let by_bundle = AppIdentity {
            pid: 10,
            bundle_id: Some("com.tencent.meeting".into()),
            name: None,
        };
        assert!(detect_meeting(Some(&by_bundle), &[]));

        let by_name = AppIdentity {
            pid: 11,
            bundle_id: None,
            name: Some("飞书会议".into()),
        };
        assert!(detect_meeting(Some(&by_name), &[]));

        let native_share = vec![WindowSnapshot {
            owner_pid: 50,
            owner_name: Some("ScreenSharingAgent".into()),
            layer: 25,
            alpha: 1.0,
            bounds: ScreenRect { x: 400.0, y: 10.0, width: 300.0, height: 40.0 },
        }];
        assert!(detect_meeting(None, &native_share));
    }

    #[test]
    fn event_payload_json_contract() {
        let state = SystemState { locked: true, fullscreen: false, meeting: true };
        let wake_unlock = WakeEvent { reason: WakeReason::Unlock };
        let wake_sleep = WakeEvent { reason: WakeReason::Sleep };

        // Verify exact serde field names via tauri::serde_json or custom check:
        let s_json = serde_json::to_string(&state).unwrap();
        assert_eq!(s_json, r#"{"locked":true,"fullscreen":false,"meeting":true}"#);
        assert_eq!(serde_json::to_string(&wake_unlock).unwrap(), r#"{"reason":"unlock"}"#);
        assert_eq!(serde_json::to_string(&wake_sleep).unwrap(), r#"{"reason":"sleep"}"#);
    }
}
