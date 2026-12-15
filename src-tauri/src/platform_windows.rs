//! Windows native system state detection, toast notifications, and OS version helpers.

#![cfg(target_os = "windows")]

use crate::system::{
    is_fullscreen_rect, is_ignored_fullscreen_owner, is_meeting_app_name, ScreenRect, SystemState,
};
use std::os::windows::process::CommandExt;
use std::path::Path;
use std::process::Command;

const CREATE_NO_WINDOW: u32 = 0x0800_0000;
const DESKTOP_READOBJECTS: u32 = 0x0001;

pub fn idle_seconds() -> f64 {
    use windows_sys::Win32::System::SystemInformation::GetTickCount;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};
    let mut info =
        LASTINPUTINFO { cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32, dwTime: 0 };
    unsafe {
        if GetLastInputInfo(&mut info) != 0 {
            GetTickCount().wrapping_sub(info.dwTime) as f64 / 1000.0
        } else {
            0.0
        }
    }
}

pub fn is_screen_locked() -> bool {
    use windows_sys::Win32::System::StationsAndDesktops::{CloseDesktop, OpenInputDesktop};
    unsafe {
        // When the workstation is locked (Winlogon desktop active), OpenInputDesktop fails for
        // regular user processes and returns null.
        let hdesk = OpenInputDesktop(0, 0, DESKTOP_READOBJECTS);
        if hdesk.is_null() {
            true
        } else {
            CloseDesktop(hdesk);
            false
        }
    }
}

fn process_image_basename(pid: u32) -> Option<String> {
    use windows_sys::Win32::Foundation::CloseHandle;
    use windows_sys::Win32::System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, PROCESS_QUERY_LIMITED_INFORMATION,
    };
    if pid == 0 {
        return None;
    }
    unsafe {
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if handle.is_null() {
            return None;
        }
        let mut buf = vec![0u16; 512];
        let mut len = buf.len() as u32;
        let ok = QueryFullProcessImageNameW(handle, 0, buf.as_mut_ptr(), &mut len);
        CloseHandle(handle);
        if ok == 0 || len == 0 {
            return None;
        }
        let full = String::from_utf16_lossy(&buf[..len as usize]);
        Path::new(&full).file_name().map(|n| n.to_string_lossy().into_owned())
    }
}

fn foreground_info() -> Option<(windows_sys::Win32::Foundation::HWND, u32, Option<String>)> {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetForegroundWindow, GetWindowThreadProcessId,
    };
    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd.is_null() {
            return None;
        }
        let mut pid: u32 = 0;
        GetWindowThreadProcessId(hwnd, &mut pid);
        let name = process_image_basename(pid);
        Some((hwnd, pid, name))
    }
}

fn window_class_name(hwnd: windows_sys::Win32::Foundation::HWND) -> Option<String> {
    use windows_sys::Win32::UI::WindowsAndMessaging::GetClassNameW;
    let mut buf = [0u16; 128];
    let len = unsafe { GetClassNameW(hwnd, buf.as_mut_ptr(), buf.len() as i32) };
    if len > 0 {
        Some(String::from_utf16_lossy(&buf[..len as usize]))
    } else {
        None
    }
}

fn is_foreground_fullscreen(
    hwnd: windows_sys::Win32::Foundation::HWND,
    pid: u32,
    proc_name: Option<&str>,
) -> bool {
    use windows_sys::Win32::Foundation::{RECT, S_OK};
    use windows_sys::Win32::Graphics::Gdi::{
        GetMonitorInfoW, MonitorFromWindow, MONITORINFO, MONITOR_DEFAULTTONEAREST,
    };
    use windows_sys::Win32::UI::Shell::{
        SHQueryUserNotificationState, QUERY_USER_NOTIFICATION_STATE, QUNS_BUSY,
        QUNS_PRESENTATION_MODE, QUNS_RUNNING_D3D_FULL_SCREEN,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetDesktopWindow, GetShellWindow, GetWindowRect,
    };

    if pid == std::process::id() {
        return false;
    }
    unsafe {
        if hwnd == GetDesktopWindow() || hwnd == GetShellWindow() {
            return false;
        }
    }
    if let Some(cls) = window_class_name(hwnd) {
        if is_ignored_fullscreen_owner(&cls) {
            return false;
        }
    }
    if let Some(name) = proc_name {
        if is_ignored_fullscreen_owner(name) {
            return false;
        }
    }

    // 1. Shell user notification state covers D3D fullscreen and presentation mode.
    let mut quns: QUERY_USER_NOTIFICATION_STATE = 0;
    if unsafe { SHQueryUserNotificationState(&mut quns) } == S_OK
        && matches!(quns, QUNS_BUSY | QUNS_RUNNING_D3D_FULL_SCREEN | QUNS_PRESENTATION_MODE)
    {
        return true;
    }

    // 2. Fallback: compare foreground window rect against its monitor's full frame.
    unsafe {
        let mut wr = RECT { left: 0, top: 0, right: 0, bottom: 0 };
        if GetWindowRect(hwnd, &mut wr) == 0 {
            return false;
        }
        let hmon = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
        if hmon.is_null() {
            return false;
        }
        let mut mi: MONITORINFO = std::mem::zeroed();
        mi.cbSize = std::mem::size_of::<MONITORINFO>() as u32;
        if GetMonitorInfoW(hmon, &mut mi) == 0 {
            return false;
        }
        let win_rect = ScreenRect {
            x: wr.left as f64,
            y: wr.top as f64,
            width: (wr.right - wr.left) as f64,
            height: (wr.bottom - wr.top) as f64,
        };
        let mon_rect = ScreenRect {
            x: mi.rcMonitor.left as f64,
            y: mi.rcMonitor.top as f64,
            width: (mi.rcMonitor.right - mi.rcMonitor.left) as f64,
            height: (mi.rcMonitor.bottom - mi.rcMonitor.top) as f64,
        };
        is_fullscreen_rect(win_rect, mon_rect)
    }
}

pub fn poll_system_state() -> SystemState {
    if is_screen_locked() {
        return SystemState { locked: true, fullscreen: false, meeting: false };
    }
    let Some((hwnd, pid, proc_name)) = foreground_info() else {
        return SystemState { locked: false, fullscreen: false, meeting: false };
    };
    let fullscreen = is_foreground_fullscreen(hwnd, pid, proc_name.as_deref());
    let meeting = proc_name.as_deref().is_some_and(is_meeting_app_name);
    SystemState { locked: false, fullscreen, meeting }
}

/// Triggers a Windows toast notification via PowerShell WinRT APIs using environment variables
/// and DOM text nodes so arbitrary characters in title/body cannot inject PowerShell or XML.
pub fn send_notification(title: &str, body: &str) -> Result<(), String> {
    const SCRIPT: &str = "\
$ErrorActionPreference = 'Stop'; \
[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null; \
[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null; \
$tmpl = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02); \
$nodes = $tmpl.GetElementsByTagName('text'); \
$nodes.Item(0).AppendChild($tmpl.CreateTextNode([string]$env:HF_NOTIF_TITLE)) | Out-Null; \
$nodes.Item(1).AppendChild($tmpl.CreateTextNode([string]$env:HF_NOTIF_BODY)) | Out-Null; \
$toast = [Windows.UI.Notifications.ToastNotification]::new($tmpl); \
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('HappyFoo').Show($toast)";

    let output = Command::new("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", SCRIPT])
        .env("HF_NOTIF_TITLE", title)
        .env("HF_NOTIF_BODY", body)
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .map_err(|e| format!("failed to run powershell toast notification: {e}"))?;

    if output.status.success() {
        Ok(())
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        Err(if stderr.is_empty() {
            format!("powershell exited with {}", output.status)
        } else {
            stderr
        })
    }
}

pub fn os_version() -> String {
    use windows_sys::Win32::System::SystemInformation::OSVERSIONINFOW;
    #[link(name = "ntdll")]
    extern "system" {
        fn RtlGetVersion(lp_version_information: *mut OSVERSIONINFOW) -> i32;
    }
    unsafe {
        let mut info: OSVERSIONINFOW = std::mem::zeroed();
        info.dwOSVersionInfoSize = std::mem::size_of::<OSVERSIONINFOW>() as u32;
        if RtlGetVersion(&mut info) == 0 {
            return format!("{}.{}.{}", info.dwMajorVersion, info.dwMinorVersion, info.dwBuildNumber);
        }
    }
    "unknown".to_string()
}
