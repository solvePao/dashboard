#[cfg(not(any(test, coverage)))]
pub mod walkie;
#[cfg(not(any(test, coverage)))]
pub use walkie::room::WalkieGroupObject;
pub mod common;
pub mod db;
pub mod models;
pub mod objects;
pub mod routes;
pub mod services;
pub mod utils;

#[cfg(not(any(test, coverage)))]
#[cfg(not(test))]
pub use objects::{ClientGatewayObject, PairingObject};

#[cfg(not(any(test, coverage)))]
#[cfg(not(test))]
use utils::{
    allowed_origins, apply_cors, cors_preflight, is_websocket_upgrade, request_origin,
};
#[cfg(not(any(test, coverage)))]
#[cfg(not(test))]
use worker::*;

#[cfg(not(any(test, coverage)))]
#[cfg(not(test))]
#[event(fetch)]
async fn main(mut req: Request, env: Env, context: Context) -> Result<Response> {
    let request_id = request_id(&req);
    let method = req.method().to_string();
    let route = safe_route(&req.path());
    let started_at = Date::now().as_millis();
    if let Ok(headers) = req.headers_mut() {
        let _ = headers.set("X-Request-ID", &request_id);
    }
    let allowed = allowed_origins(&env);
    let origin = request_origin(&req);

    if req.method() == Method::Options {
        return cors_preflight(origin.as_deref(), &allowed);
    }

    let context = &context;
    let res = Router::new()
        // Auth & User routes
        .post_async("/api/auth/google", |req, ctx| async move {
            routes::auth::google_auth(req, ctx).await
        })
        .get_async("/api/users/:sub", move |req, ctx| async move {
            routes::auth::get_user(req, ctx, context).await
        })
        .get_async("/api/auth/me", move |req, ctx| async move {
            routes::auth::get_me(req, ctx, context).await
        })
        .post_async("/api/auth/logout", |req, ctx| async move {
            routes::auth::logout(req, ctx).await
        })
        // Device pairing & QR routes
        .post_async("/api/auth/device/session", |req, ctx| async move {
            routes::device::create_session(req, ctx).await
        })
        .post_async("/api/auth/device/authorize", |req, ctx| async move {
            routes::device::authorize_device(req, ctx).await
        })
        .post_async("/api/auth/device/check", |req, ctx| async move {
            routes::device::check_session(req, ctx).await
        })
        .get_async("/api/live/pairing/:session_id", |req, ctx| async move {
            routes::device::live_pairing(req, ctx).await
        })
        .get_async("/api/live", |req, ctx| async move {
            routes::device::live_hub(req, ctx).await
        })
        .get_async("/api/devices", |req, ctx| async move {
            routes::device::get_devices(req, ctx).await
        })
        .get_async("/api/live/device/:token", move |req, ctx| async move {
            routes::device::live_device(req, ctx, context).await
        })
        .delete_async("/api/devices/:token", |req, ctx| async move {
            routes::device::revoke_device(req, ctx).await
        })
        .post_async("/api/devices/:token/reauthorize", |req, ctx| async move {
            routes::device::reauthorize_device(req, ctx).await
        })
        .get_async("/api/devices/:token/widgets", |req, ctx| async move {
            routes::device::get_device_widgets(req, ctx).await
        })
        .put_async("/api/devices/:token/widgets", |req, ctx| async move {
            routes::device::save_device_widgets(req, ctx).await
        })
        .get_async("/api/device-widgets", |req, ctx| async move {
            routes::device::get_own_widgets(req, ctx).await
        })
        .get_async("/api/walkie-talkie/groups", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .post_async("/api/walkie-talkie/groups", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .post_async("/api/walkie-talkie/join", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .patch_async("/api/walkie-talkie/groups/:group", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .delete_async("/api/walkie-talkie/groups/:group", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .post_async("/api/walkie-talkie/groups/:group/invite", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .delete_async("/api/walkie-talkie/groups/:group/invite", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .delete_async("/api/walkie-talkie/groups/:group/members/:member", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .get_async("/api/walkie-talkie/device-code", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .post_async("/api/walkie-talkie/device-code", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .delete_async("/api/walkie-talkie/device-code", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .post_async("/api/walkie-talkie/groups/:group/device-preview", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .post_async("/api/walkie-talkie/groups/:group/devices", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .post_async("/api/walkie-talkie/active", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .post_async("/api/walkie-talkie/activity", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .post_async("/api/walkie-talkie/memberships", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .post_async("/api/walkie-talkie/availability", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .post_async("/api/walkie-talkie/diagnostics", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .post_async("/api/walkie-talkie/connect", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .post_async("/api/walkie-talkie/call-state", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .post_async("/api/walkie-talkie/media", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .post_async("/api/walkie-talkie/wake", |req, ctx| async move { walkie::api::handle(req, ctx).await })
        .run(req, env)
        .await
        .map_err(|error| {
            let detail = crate::utils::safe_error_detail(&error);
            console_error!(
                "request handler failed request_id={} method={} route={} duration_ms={} detail={}",
                request_id,
                method,
                route,
                Date::now().as_millis().saturating_sub(started_at),
                detail
            );
            error
        })?;

    let status = res.status_code();
    if status >= 500 {
        console_error!(
            "request failed request_id={} method={} route={} status={} duration_ms={}",
            request_id,
            method,
            route,
            status,
            Date::now().as_millis().saturating_sub(started_at)
        );
    }

    // Upgrades pass through untouched (see `is_websocket_upgrade`).
    if is_websocket_upgrade(res.status_code()) {
        return Ok(res);
    }
    let headers = res.headers().clone();
    headers.set("X-Request-ID", &request_id)?;
    let res = res.with_headers(headers);
    apply_cors(origin.as_deref(), &allowed, res)
}

fn request_id(req: &Request) -> String {
    req.headers()
        .get("X-Request-ID")
        .ok()
        .flatten()
        .filter(|value| {
            is_valid_request_id(value)
        })
        .unwrap_or_else(|| {
            crate::utils::generate_secure_token()
                .map(|token| token[..32].to_string())
                .unwrap_or_else(|_| "request-id-unavailable".to_string())
        })
}

fn is_valid_request_id(value: &str) -> bool {
    let uuid_lengths = [8, 4, 4, 4, 12];
    let uuid = value.split('-').collect::<Vec<_>>();
    if uuid.len() == uuid_lengths.len()
        && uuid.iter().zip(uuid_lengths).all(|(part, length)| {
            part.len() == length && part.bytes().all(|byte| byte.is_ascii_hexdigit())
        })
    {
        return true;
    }

    let parts = value.split('-').collect::<Vec<_>>();
    matches!(parts.as_slice(), ["web" | "mobile", time, random]
        if !time.is_empty()
            && time.len() <= 10
            && !random.is_empty()
            && random.len() <= 11
            && random.bytes().filter(u8::is_ascii_digit).count() < 9
            && time.bytes().chain(random.bytes()).all(|byte| byte.is_ascii_alphanumeric()))
}

fn safe_route(path: &str) -> String {
    let segments: Vec<&str> = path.trim_matches('/').split('/').collect();
    match segments.as_slice() {
        ["api", "auth", route @ ..] if !route.is_empty() => format!("/api/auth/{}", route[0]),
        ["api", "users", ..] => "/api/users/:id".to_string(),
        ["api", "devices", ..] => "/api/devices/:route".to_string(),
        ["api", "device-widgets"] => "/api/device-widgets".to_string(),
        ["api", "live", ..] => "/api/live".to_string(),
        ["api", "walkie-talkie", ..] => "/api/walkie-talkie".to_string(),
        _ => "/other".to_string(),
    }
}
