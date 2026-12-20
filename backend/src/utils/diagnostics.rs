use std::fmt::Display;

/// Keeps Worker diagnostics useful while removing common credential and PII shapes.
pub fn safe_error_detail(error: impl Display) -> String {
    let mut output = Vec::new();
    let mut redact_next = false;
    for part in error.to_string().split_whitespace().take(32) {
        let lower = part.to_ascii_lowercase();
        let digits = part.bytes().filter(u8::is_ascii_digit).count();
        let token_like = part.len() >= 24
            && part
                .bytes()
                .all(|byte| byte.is_ascii_alphanumeric() || b"._~+/-=".contains(&byte));
        let redact = redact_next || part.contains('@') || digits >= 9 || token_like;
        output.push(if redact {
            "[REDACTED]".to_string()
        } else {
            part.chars().take(96).collect()
        });
        redact_next = lower == "bearer";
    }
    let detail = output.join(" ");
    detail.chars().take(512).collect()
}
