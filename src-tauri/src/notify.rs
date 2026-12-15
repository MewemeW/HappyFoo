//! Native notification text sanitization and platform dispatch.

#[cfg(target_os = "macos")]
use crate::platform_macos as platform;
#[cfg(target_os = "windows")]
use crate::platform_windows as platform;
#[cfg(not(any(target_os = "macos", target_os = "windows")))]
use crate::platform_other as platform;

const DEFAULT_TITLE: &str = "HappyFoo";
const MAX_TITLE_CHARS: usize = 200;
const MAX_BODY_CHARS: usize = 1000;

/// Truncates a string to at most `max_chars` Unicode scalar values.
fn truncate_chars(s: &str, max_chars: usize) -> String {
    s.chars().take(max_chars).collect()
}

/// Sanitizes a notification title into a single clean line safe for OS argv / env passing.
/// Strips NUL and control characters, collapses line breaks / whitespace, and falls back to `"HappyFoo"`.
pub fn sanitize_title(raw: &str) -> String {
    let mut cleaned = String::with_capacity(raw.len());
    let mut prev_space = false;
    for ch in raw.chars() {
        if ch == '\0' {
            continue;
        }
        if ch == '\r' || ch == '\n' || ch == '\t' || ch.is_whitespace() {
            if !prev_space {
                cleaned.push(' ');
                prev_space = true;
            }
            continue;
        }
        if ch.is_control() {
            continue;
        }
        cleaned.push(ch);
        prev_space = false;
    }
    let trimmed = cleaned.trim();
    if trimmed.is_empty() {
        DEFAULT_TITLE.to_string()
    } else {
        truncate_chars(trimmed, MAX_TITLE_CHARS)
    }
}

/// Sanitizes a notification body for OS argv / env passing:
/// normalizes CRLF/CR to LF, replaces tabs with spaces, strips NUL and other control chars.
pub fn sanitize_body(raw: &str) -> String {
    let normalized = raw.replace("\r\n", "\n").replace('\r', "\n");
    let mut cleaned = String::with_capacity(normalized.len());
    for ch in normalized.chars() {
        if ch == '\0' {
            continue;
        }
        if ch == '\t' {
            cleaned.push(' ');
            continue;
        }
        if ch.is_control() && ch != '\n' {
            continue;
        }
        cleaned.push(ch);
    }
    truncate_chars(cleaned.trim(), MAX_BODY_CHARS)
}

/// Prepares `(title, body)` for native delivery. Returns `None` if both inputs contain no printable content.
pub fn prepare_notification(title: &str, body: &str) -> Option<(String, String)> {
    let raw_title_has_text = title.chars().any(|c| !c.is_control() && !c.is_whitespace());
    let clean_body = sanitize_body(body);
    if !raw_title_has_text && clean_body.is_empty() {
        return None;
    }
    let clean_title = sanitize_title(title);
    Some((clean_title, clean_body))
}

/// Sends a native OS notification after sanitizing the text.
pub fn send(title: &str, body: &str) -> Result<(), String> {
    let Some((clean_title, clean_body)) = prepare_notification(title, body) else {
        return Ok(());
    };
    platform::send_notification(&clean_title, &clean_body)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn title_sanitization_strips_controls_and_flattens_newlines() {
        assert_eq!(sanitize_title("  HappyFoo\r\nReminder\t! "), "HappyFoo Reminder !");
        assert_eq!(sanitize_title("hi\0there\x07\x1b"), "hithere");
        assert_eq!(sanitize_title("   \n\t\0  "), "HappyFoo");
        // Quotes, backslashes, and shell metacharacters are preserved verbatim (passed safely via argv/env).
        assert_eq!(
            sanitize_title(r#"Mitten: "喝水了。" $(rm -rf) \ `test`"#),
            r#"Mitten: "喝水了。" $(rm -rf) \ `test`"#
        );
    }

    #[test]
    fn body_sanitization_normalizes_newlines_and_strips_nul() {
        assert_eq!(sanitize_body("喝水了。\r\n顺便给我也倒一点。\r"), "喝水了。\n顺便给我也倒一点。");
        assert_eq!(sanitize_body("a\0b\x08\tc"), "ab c");
        assert_eq!(sanitize_body("  \"quotes\" & <tags> 'single'  "), "\"quotes\" & <tags> 'single'");
    }

    #[test]
    fn prepare_notification_handles_empty_and_partial_inputs() {
        assert_eq!(prepare_notification("", ""), None);
        assert_eq!(prepare_notification(" \0\n ", "\t\r\n"), None);
        assert_eq!(
            prepare_notification("", "喝水了。"),
            Some(("HappyFoo".to_string(), "喝水了。".to_string()))
        );
        assert_eq!(
            prepare_notification("收工！", ""),
            Some(("收工！".to_string(), String::new()))
        );
    }

    #[test]
    fn truncation_respects_utf8_char_boundaries() {
        let long_cjk = "喝".repeat(300);
        let t = sanitize_title(&long_cjk);
        assert_eq!(t.chars().count(), MAX_TITLE_CHARS);

        let long_body = "水".repeat(1200);
        let b = sanitize_body(&long_body);
        assert_eq!(b.chars().count(), MAX_BODY_CHARS);
    }
}
