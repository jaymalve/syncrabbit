use std::sync::Arc;

use axum::extract::ws::WebSocketUpgrade;
use axum::extract::{Path, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::IntoResponse;
use axum::routing::get;
use axum::Router;
use tower_http::cors::CorsLayer;

use syncrabbit_engine::ws_handler;

use syncrabbit_engine::pipeline::PipelineManager;

pub struct WsState {
    pub pipeline_manager: Arc<PipelineManager>,
    pub base_domain: String,
}

pub fn build_ws_router(state: Arc<WsState>) -> Router {
    Router::new()
        // Production: database ID from subdomain at root URL
        // Example: wss://<database-id>.syncrabbit.live
        .route("/", get(ws_handler_subdomain))
        // Local/dev: database ID from path (ws://localhost:3001/ws/abc123)
        .route("/ws/{database_id}", get(ws_handler_path))
        .route("/health", get(health))
        .with_state(state)
        .layer(CorsLayer::permissive())
}

/// Production handler: extract database ID from Host header subdomain.
async fn ws_handler_subdomain(
    ws: WebSocketUpgrade,
    headers: HeaderMap,
    State(state): State<Arc<WsState>>,
) -> impl IntoResponse {
    let host = headers
        .get("host")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("");

    let database_id = match extract_database_id(host, &state.base_domain) {
        Some(id) => id,
        None => return StatusCode::BAD_REQUEST.into_response(),
    };

    upgrade_for_database(ws, &state, &database_id).await
}

/// Dev/local handler: extract database ID from URL path.
async fn ws_handler_path(
    ws: WebSocketUpgrade,
    State(state): State<Arc<WsState>>,
    Path(database_id): Path<String>,
) -> impl IntoResponse {
    upgrade_for_database(ws, &state, &database_id).await
}

async fn upgrade_for_database(
    ws: WebSocketUpgrade,
    state: &WsState,
    database_id: &str,
) -> axum::response::Response {
    // Accept connections for any registered database, even if the pipeline isn't running yet.
    // The pipeline will start on-demand when the first subscriber sends a Subscribe message.
    if !state.pipeline_manager.is_registered(database_id) {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    }

    let ws_state = state.pipeline_manager.get_or_create_ws_state(database_id);

    ws.on_upgrade(move |socket| ws_handler::handle_socket(socket, ws_state))
        .into_response()
}

async fn health() -> &'static str {
    "ok"
}

/// Extract database ID from subdomain.
/// "abc123.syncrabbit.live" -> Some("abc123")
/// "api.syncrabbit.live" -> None (reserved)
/// "syncrabbit.live" -> None
fn extract_database_id(host: &str, base_domain: &str) -> Option<String> {
    let host_without_port = host.split(':').next().unwrap_or(host);
    let suffix = format!(".{}", base_domain);
    if !host_without_port.ends_with(&suffix) {
        return None;
    }
    let subdomain = &host_without_port[..host_without_port.len() - suffix.len()];
    // Enforce exactly one label: <database-id>.<base_domain>
    if subdomain.contains('.')
        || subdomain.is_empty()
        || subdomain == "api"
        || subdomain == "www"
        || subdomain == "app"
        || subdomain == "docs"
    {
        return None;
    }
    Some(subdomain.to_string())
}

#[cfg(test)]
mod tests {
    use super::extract_database_id;

    #[test]
    fn extracts_database_id_from_host() {
        assert_eq!(
            extract_database_id("abc123.syncrabbit.live", "syncrabbit.live"),
            Some("abc123".to_string())
        );
    }

    #[test]
    fn rejects_reserved_subdomains() {
        assert_eq!(
            extract_database_id("api.syncrabbit.live", "syncrabbit.live"),
            None
        );
        assert_eq!(
            extract_database_id("www.syncrabbit.live", "syncrabbit.live"),
            None
        );
        assert_eq!(
            extract_database_id("app.syncrabbit.live", "syncrabbit.live"),
            None
        );
        assert_eq!(
            extract_database_id("docs.syncrabbit.live", "syncrabbit.live"),
            None
        );
    }

    #[test]
    fn rejects_root_host_and_multi_label_subdomain() {
        assert_eq!(
            extract_database_id("syncrabbit.live", "syncrabbit.live"),
            None
        );
        assert_eq!(
            extract_database_id("a.b.syncrabbit.live", "syncrabbit.live"),
            None
        );
    }
}
