//! macOS native system state detection, notifications, and OS version helpers.
//!
//! All CoreFoundation / CoreGraphics FFI calls guard against null pointers and
//! type mismatches and release owned `Create`/`Copy` objects via RAII (`CfGuard`).
//! Objective-C calls run inside `objc2::rc::autoreleasepool` so calling them from
//! the background watcher thread never leaks autoreleased objects.

#![cfg(target_os = "macos")]

use crate::system::{
    detect_fullscreen_from_windows, detect_meeting, evaluate_session_lock, AppIdentity, ScreenRect,
    SystemState, WindowSnapshot,
};
use objc2::rc::autoreleasepool;
use objc2::runtime::{AnyClass, AnyObject};
use objc2::msg_send;
use std::ffi::{c_char, c_void, CStr};
use std::process::Command;

const K_CF_STRING_ENCODING_UTF8: u32 = 0x0800_0100;
const K_CF_NUMBER_SINT32_TYPE: isize = 3;
const K_CF_NUMBER_SINT64_TYPE: isize = 4;
const K_CF_NUMBER_FLOAT64_TYPE: isize = 6;

const K_CG_WINDOW_LIST_OPTION_ON_SCREEN_ONLY: u32 = 1 << 0;
const K_CG_WINDOW_LIST_EXCLUDE_DESKTOP_ELEMENTS: u32 = 1 << 4;
const K_CG_NULL_WINDOW_ID: u32 = 0;

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct CGPoint {
    x: f64,
    y: f64,
}

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct CGSize {
    width: f64,
    height: f64,
}

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct CGRect {
    origin: CGPoint,
    size: CGSize,
}

#[link(name = "CoreFoundation", kind = "framework")]
extern "C" {
    fn CFRelease(cf: *const c_void);
    fn CFGetTypeID(cf: *const c_void) -> usize;
    fn CFBooleanGetTypeID() -> usize;
    fn CFBooleanGetValue(boolean: *const c_void) -> u8;
    fn CFNumberGetTypeID() -> usize;
    fn CFNumberGetValue(number: *const c_void, the_type: isize, value_ptr: *mut c_void) -> u8;
    fn CFStringGetTypeID() -> usize;
    fn CFStringCreateWithBytes(
        alloc: *const c_void,
        bytes: *const u8,
        num_bytes: isize,
        encoding: u32,
        is_external_representation: u8,
    ) -> *const c_void;
    fn CFStringGetLength(the_string: *const c_void) -> isize;
    fn CFStringGetMaximumSizeForEncoding(length: isize, encoding: u32) -> isize;
    fn CFStringGetCString(
        the_string: *const c_void,
        buffer: *mut c_char,
        buffer_size: isize,
        encoding: u32,
    ) -> u8;
    fn CFDictionaryGetTypeID() -> usize;
    fn CFDictionaryGetValue(dict: *const c_void, key: *const c_void) -> *const c_void;
    fn CFArrayGetTypeID() -> usize;
    fn CFArrayGetCount(array: *const c_void) -> isize;
    fn CFArrayGetValueAtIndex(array: *const c_void, idx: isize) -> *const c_void;
}

#[link(name = "CoreGraphics", kind = "framework")]
extern "C" {
    fn CGEventSourceSecondsSinceLastEventType(state: i32, event_type: u32) -> f64;
    fn CGSessionCopyCurrentDictionary() -> *const c_void;
    fn CGWindowListCopyWindowInfo(option: u32, relative_to_window: u32) -> *const c_void;
    fn CGRectMakeWithDictionaryRepresentation(dict: *const c_void, rect: *mut CGRect) -> u8;
    fn CGGetActiveDisplayList(
        max_displays: u32,
        active_displays: *mut u32,
        display_count: *mut u32,
    ) -> i32;
    fn CGDisplayBounds(display: u32) -> CGRect;
}

#[link(name = "AppKit", kind = "framework")]
extern "C" {}

/// RAII owner for CoreFoundation `Create` / `Copy` pointers.
struct CfGuard(*const c_void);

impl CfGuard {
    fn new(ptr: *const c_void) -> Option<Self> {
        if ptr.is_null() {
            None
        } else {
            Some(Self(ptr))
        }
    }

    fn as_ptr(&self) -> *const c_void {
        self.0
    }
}

impl Drop for CfGuard {
    fn drop(&mut self) {
        if !self.0.is_null() {
            unsafe { CFRelease(self.0) };
        }
    }
}

fn cf_string(s: &str) -> Option<CfGuard> {
    let ptr = unsafe {
        CFStringCreateWithBytes(
            std::ptr::null(),
            s.as_ptr(),
            s.len() as isize,
            K_CF_STRING_ENCODING_UTF8,
            0,
        )
    };
    CfGuard::new(ptr)
}

unsafe fn cf_string_to_rust(cf: *const c_void) -> Option<String> {
    if cf.is_null() || CFGetTypeID(cf) != CFStringGetTypeID() {
        return None;
    }
    let len = CFStringGetLength(cf);
    if len < 0 {
        return None;
    }
    let max_size = CFStringGetMaximumSizeForEncoding(len, K_CF_STRING_ENCODING_UTF8) + 1;
    if max_size <= 0 {
        return None;
    }
    let mut buf = vec![0u8; max_size as usize];
    if CFStringGetCString(
        cf,
        buf.as_mut_ptr() as *mut c_char,
        max_size,
        K_CF_STRING_ENCODING_UTF8,
    ) != 0
    {
        Some(CStr::from_ptr(buf.as_ptr() as *const c_char).to_string_lossy().into_owned())
    } else {
        None
    }
}

unsafe fn cf_dict_get_bool(dict: *const c_void, key: &str) -> Option<bool> {
    let cf_key = cf_string(key)?;
    let val = CFDictionaryGetValue(dict, cf_key.as_ptr());
    if val.is_null() {
        return None;
    }
    let tid = CFGetTypeID(val);
    if tid == CFBooleanGetTypeID() {
        Some(CFBooleanGetValue(val) != 0)
    } else if tid == CFNumberGetTypeID() {
        let mut n: i32 = 0;
        if CFNumberGetValue(val, K_CF_NUMBER_SINT32_TYPE, &mut n as *mut i32 as *mut c_void) != 0 {
            Some(n != 0)
        } else {
            None
        }
    } else {
        None
    }
}

unsafe fn cf_dict_get_i64(dict: *const c_void, key: &str) -> Option<i64> {
    let cf_key = cf_string(key)?;
    let val = CFDictionaryGetValue(dict, cf_key.as_ptr());
    if val.is_null() || CFGetTypeID(val) != CFNumberGetTypeID() {
        return None;
    }
    let mut n: i64 = 0;
    if CFNumberGetValue(val, K_CF_NUMBER_SINT64_TYPE, &mut n as *mut i64 as *mut c_void) != 0 {
        Some(n)
    } else {
        None
    }
}

unsafe fn cf_dict_get_f64(dict: *const c_void, key: &str) -> Option<f64> {
    let cf_key = cf_string(key)?;
    let val = CFDictionaryGetValue(dict, cf_key.as_ptr());
    if val.is_null() || CFGetTypeID(val) != CFNumberGetTypeID() {
        return None;
    }
    let mut n: f64 = 0.0;
    if CFNumberGetValue(val, K_CF_NUMBER_FLOAT64_TYPE, &mut n as *mut f64 as *mut c_void) != 0 {
        Some(n)
    } else {
        None
    }
}

unsafe fn cf_dict_get_string(dict: *const c_void, key: &str) -> Option<String> {
    let cf_key = cf_string(key)?;
    let val = CFDictionaryGetValue(dict, cf_key.as_ptr());
    cf_string_to_rust(val)
}

unsafe fn cf_dict_get_rect(dict: *const c_void, key: &str) -> Option<ScreenRect> {
    let cf_key = cf_string(key)?;
    let val = CFDictionaryGetValue(dict, cf_key.as_ptr());
    if val.is_null() || CFGetTypeID(val) != CFDictionaryGetTypeID() {
        return None;
    }
    let mut rect = CGRect::default();
    if CGRectMakeWithDictionaryRepresentation(val, &mut rect) != 0 {
        Some(ScreenRect {
            x: rect.origin.x,
            y: rect.origin.y,
            width: rect.size.width,
            height: rect.size.height,
        })
    } else {
        None
    }
}

unsafe fn nsstring_to_rust(ns: *mut AnyObject) -> Option<String> {
    if ns.is_null() {
        return None;
    }
    let ptr: *const c_char = msg_send![ns, UTF8String];
    if ptr.is_null() {
        return None;
    }
    Some(CStr::from_ptr(ptr).to_string_lossy().into_owned())
}

pub fn idle_seconds() -> f64 {
    // kCGEventSourceStateHIDSystemState (1), kCGAnyInputEventType (u32::MAX)
    unsafe { CGEventSourceSecondsSinceLastEventType(1, u32::MAX) }
}

pub fn is_screen_locked() -> bool {
    let Some(dict) = CfGuard::new(unsafe { CGSessionCopyCurrentDictionary() }) else {
        return false;
    };
    unsafe {
        if CFGetTypeID(dict.as_ptr()) != CFDictionaryGetTypeID() {
            return false;
        }
        let screen_locked = cf_dict_get_bool(dict.as_ptr(), "CGSSessionScreenIsLocked");
        let on_console = cf_dict_get_bool(dict.as_ptr(), "kCGSSessionOnConsoleKey");
        evaluate_session_lock(screen_locked, on_console)
    }
}

fn frontmost_app() -> Option<AppIdentity> {
    autoreleasepool(|_| unsafe {
        let cls = AnyClass::get(c"NSWorkspace")?;
        let ws: *mut AnyObject = msg_send![cls, sharedWorkspace];
        if ws.is_null() {
            return None;
        }
        let app: *mut AnyObject = msg_send![ws, frontmostApplication];
        if app.is_null() {
            return None;
        }
        let pid: i32 = msg_send![app, processIdentifier];
        let bid: *mut AnyObject = msg_send![app, bundleIdentifier];
        let name: *mut AnyObject = msg_send![app, localizedName];
        Some(AppIdentity {
            pid: u32::try_from(pid).unwrap_or(0),
            bundle_id: nsstring_to_rust(bid),
            name: nsstring_to_rust(name),
        })
    })
}

fn active_displays() -> Vec<ScreenRect> {
    let mut count: u32 = 0;
    let status = unsafe { CGGetActiveDisplayList(0, std::ptr::null_mut(), &mut count) };
    if status != 0 || count == 0 {
        return Vec::new();
    }
    let mut ids = vec![0u32; count as usize];
    let mut filled: u32 = 0;
    let status = unsafe { CGGetActiveDisplayList(count, ids.as_mut_ptr(), &mut filled) };
    if status != 0 {
        return Vec::new();
    }
    ids.truncate(filled as usize);
    ids.into_iter()
        .map(|id| {
            let r = unsafe { CGDisplayBounds(id) };
            ScreenRect {
                x: r.origin.x,
                y: r.origin.y,
                width: r.size.width,
                height: r.size.height,
            }
        })
        .collect()
}

fn onscreen_windows() -> Vec<WindowSnapshot> {
    let options =
        K_CG_WINDOW_LIST_OPTION_ON_SCREEN_ONLY | K_CG_WINDOW_LIST_EXCLUDE_DESKTOP_ELEMENTS;
    let Some(list) = CfGuard::new(unsafe { CGWindowListCopyWindowInfo(options, K_CG_NULL_WINDOW_ID) }) else {
        return Vec::new();
    };
    unsafe {
        if CFGetTypeID(list.as_ptr()) != CFArrayGetTypeID() {
            return Vec::new();
        }
        let count = CFArrayGetCount(list.as_ptr());
        if count <= 0 {
            return Vec::new();
        }
        let mut out = Vec::with_capacity(count as usize);
        for i in 0..count {
            let entry = CFArrayGetValueAtIndex(list.as_ptr(), i);
            if entry.is_null() || CFGetTypeID(entry) != CFDictionaryGetTypeID() {
                continue;
            }
            let Some(bounds) = cf_dict_get_rect(entry, "kCGWindowBounds") else {
                continue;
            };
            let owner_pid = cf_dict_get_i64(entry, "kCGWindowOwnerPID")
                .and_then(|p| u32::try_from(p).ok())
                .unwrap_or(0);
            let layer = cf_dict_get_i64(entry, "kCGWindowLayer")
                .and_then(|l| i32::try_from(l).ok())
                .unwrap_or(0);
            let alpha = cf_dict_get_f64(entry, "kCGWindowAlpha").unwrap_or(1.0);
            let owner_name = cf_dict_get_string(entry, "kCGWindowOwnerName");
            out.push(WindowSnapshot { owner_pid, owner_name, layer, alpha, bounds });
        }
        out
    }
}

pub fn poll_system_state() -> SystemState {
    if is_screen_locked() {
        return SystemState { locked: true, fullscreen: false, meeting: false };
    }
    let front = frontmost_app();
    let windows = onscreen_windows();
    let displays = active_displays();
    let own_pid = std::process::id();
    let front_pid = front.as_ref().map(|a| a.pid);

    let fullscreen = detect_fullscreen_from_windows(&windows, &displays, own_pid, front_pid);
    let meeting = detect_meeting(front.as_ref(), &windows);
    SystemState { locked: false, fullscreen, meeting }
}

/// Triggers a native macOS notification via `osascript` passing title and body as argv
/// so quotes, backslashes, or newlines can never inject AppleScript.
pub fn send_notification(title: &str, body: &str) -> Result<(), String> {
    let output = Command::new("/usr/bin/osascript")
        .arg("-e")
        .arg("on run argv")
        .arg("-e")
        .arg("display notification (item 1 of argv) with title (item 2 of argv)")
        .arg("-e")
        .arg("end run")
        .arg("--")
        .arg(body)
        .arg(title)
        .output()
        .map_err(|e| format!("failed to run osascript: {e}"))?;

    if output.status.success() {
        Ok(())
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        Err(if stderr.is_empty() {
            format!("osascript exited with {}", output.status)
        } else {
            stderr
        })
    }
}

pub fn os_version() -> String {
    if let Ok(output) = Command::new("/usr/bin/sw_vers").arg("-productVersion").output() {
        if output.status.success() {
            let v = String::from_utf8_lossy(&output.stdout).trim().to_string();
            if !v.is_empty() {
                return v;
            }
        }
    }
    autoreleasepool(|_| unsafe {
        let Some(cls) = AnyClass::get(c"NSProcessInfo") else {
            return "unknown".to_string();
        };
        let info: *mut AnyObject = msg_send![cls, processInfo];
        if info.is_null() {
            return "unknown".to_string();
        }
        let ver: *mut AnyObject = msg_send![info, operatingSystemVersionString];
        nsstring_to_rust(ver).unwrap_or_else(|| "unknown".to_string())
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn macos_os_version_is_non_empty() {
        let ver = os_version();
        assert!(!ver.is_empty() && ver != "unknown", "unexpected macOS version: {ver}");
    }

    #[test]
    fn macos_live_system_state_poll_does_not_crash() {
        let _ = is_screen_locked();
        let state = poll_system_state();
        // Smoke test that FFI queries succeed without crashing or leaking.
        let _ = (state.locked, state.fullscreen, state.meeting);
    }

    #[test]
    fn macos_session_dictionary_reports_on_console_key() {
        if let Some(dict) = CfGuard::new(unsafe { CGSessionCopyCurrentDictionary() }) {
            let on_console = unsafe { cf_dict_get_bool(dict.as_ptr(), "kCGSSessionOnConsoleKey") };
            assert!(
                on_console.is_some(),
                "expected live CGSession dictionary to expose kCGSSessionOnConsoleKey"
            );
        }
    }
}
