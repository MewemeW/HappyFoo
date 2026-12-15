//! Strict `https://` URL validation and safe OS default-browser launching without shell interpolation.

use std::process::Command;

pub const MAX_URL_LEN: usize = 2048;

/// Validates an external URL before handing it to the OS default browser.
///
/// Requirements:
/// - Must start with `https://`
/// - Must be <= 2048 bytes
/// - Must contain no control characters (`\r`, `\n`, `\0`, etc.) or whitespace
/// - Must contain no unencoded shell/URI-illegal characters (`"`, `\`, `` ` ``, `<`, `>`, `{`, `}`, `|`, `^`)
/// - Must have a valid non-empty host (and optional numeric port), with no `@` userinfo in authority
pub fn validate_external_url(url: &str) -> Result<&str, String> {
    if url.is_empty() {
        return Err("URL must not be empty".to_string());
    }
    if url.len() > MAX_URL_LEN {
        return Err(format!("URL exceeds maximum length of {MAX_URL_LEN} bytes"));
    }
    if !url.starts_with("https://") {
        return Err("only https:// URLs are allowed".to_string());
    }
    if url.chars().any(|c| c.is_control() || c.is_ascii_whitespace() || c.is_whitespace()) {
        return Err("URL must not contain whitespace or control characters".to_string());
    }
    if url
        .chars()
        .any(|c| matches!(c, '"' | '\\' | '`' | '<' | '>' | '{' | '}' | '|' | '^'))
    {
        return Err("URL contains invalid characters".to_string());
    }

    let rest = &url["https://".len()..];
    let authority_end = rest.find(['/', '?', '#']).unwrap_or(rest.len());
    let authority = &rest[..authority_end];
    if authority.is_empty() {
        return Err("URL must include a host".to_string());
    }
    if authority.contains('@') {
        return Err("URL authority must not contain userinfo".to_string());
    }

    let (host, port) = if authority.starts_with('[') {
        let Some(close) = authority.find(']') else {
            return Err("URL contains an unclosed IPv6 host".to_string());
        };
        let h = &authority[1..close];
        let tail = &authority[close + 1..];
        let p = if tail.is_empty() {
            None
        } else if let Some(digits) = tail.strip_prefix(':') {
            Some(digits)
        } else {
            return Err("URL contains an invalid port after IPv6 host".to_string());
        };
        (h, p)
    } else if let Some((h, p)) = authority.split_once(':') {
        (h, Some(p))
    } else {
        (authority, None)
    };

    if host.is_empty()
        || host.starts_with('.')
        || host.ends_with('.')
        || host.starts_with('-')
        || host.ends_with('-')
        || host.contains("..")
        || !host.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | ':'))
    {
        return Err("URL contains an invalid host".to_string());
    }
    if let Some(p) = port {
        if p.is_empty() || !p.chars().all(|c| c.is_ascii_digit()) || p.parse::<u16>().is_err() {
            return Err("URL contains an invalid port".to_string());
        }
    }

    Ok(url)
}

/// Opens a validated `https://` URL in the OS default browser without shell interpolation.
pub fn open_url(url: &str) -> Result<(), String> {
    let valid = validate_external_url(url)?;

    #[cfg(target_os = "macos")]
    {
        let output = Command::new("/usr/bin/open")
            .arg(valid)
            .output()
            .map_err(|e| format!("failed to launch browser via open: {e}"))?;
        if output.status.success() {
            Ok(())
        } else {
            let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
            Err(if stderr.is_empty() {
                format!("open exited with {}", output.status)
            } else {
                stderr
            })
        }
    }

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        Command::new("rundll32.exe")
            .args(["url.dll,FileProtocolHandler", valid])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("failed to open external URL: {e}"))?;
        Ok(())
    }

    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    {
        Command::new("xdg-open")
            .arg(valid)
            .spawn()
            .map_err(|e| format!("failed to open external URL via xdg-open: {e}"))?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn allows_valid_https_urls() {
        assert!(validate_external_url("https://github.com/MewemeW/HappyFoo/releases").is_ok());
        assert!(validate_external_url(
            "https://github.com/MewemeW/HappyFoo/issues/new?title=Bug&body=HappyFoo%200.1.0%0AIt's%20ok"
        )
        .is_ok());
        assert!(validate_external_url("https://discord.gg/example-invite").is_ok());
        assert!(validate_external_url("https://example.com:8443/path#section").is_ok());
    }

    #[test]
    fn rejects_non_https_schemes_and_missing_hosts() {
        assert!(validate_external_url("").is_err());
        assert!(validate_external_url("http://github.com/MewemeW/HappyFoo").is_err());
        assert!(validate_external_url("file:///etc/passwd").is_err());
        assert!(validate_external_url("javascript:alert(1)").is_err());
        assert!(validate_external_url("HTTPS://github.com/MewemeW/HappyFoo").is_err());
        assert!(validate_external_url("https://").is_err());
        assert!(validate_external_url("https:///only-path").is_err());
        assert!(validate_external_url("https://evil.com@github.com/MewemeW/HappyFoo").is_err());
        assert!(validate_external_url("https://github.com:99999/releases").is_err());
    }

    #[test]
    fn rejects_whitespace_control_chars_shell_chars_and_excess_length() {
        assert!(validate_external_url("https://github.com/MewemeW/HappyFoo releases").is_err());
        assert!(validate_external_url(" https://github.com/MewemeW/HappyFoo").is_err());
        assert!(validate_external_url("https://github.com/MewemeW/HappyFoo\n").is_err());
        assert!(validate_external_url("https://github.com/MewemeW/HappyFoo\r\n").is_err());
        assert!(validate_external_url("https://github.com/MewemeW/HappyFoo\0").is_err());
        assert!(validate_external_url("https://github.com/MewemeW/HappyFoo\t").is_err());
        assert!(validate_external_url(r#"https://github.com/a"b"#).is_err());
        assert!(validate_external_url("https://github.com/a`id`").is_err());
        assert!(validate_external_url("https://github.com/a|b").is_err());
        assert!(validate_external_url("https://github.com/a<script>").is_err());
        assert!(validate_external_url(r"https://github.com/a\b").is_err());

        let exact_max = format!("https://github.com/{}", "a".repeat(MAX_URL_LEN - "https://github.com/".len()));
        assert_eq!(exact_max.len(), MAX_URL_LEN);
        assert!(validate_external_url(&exact_max).is_ok());

        let too_long = format!("{exact_max}a");
        assert!(validate_external_url(&too_long).is_err());
    }
}
