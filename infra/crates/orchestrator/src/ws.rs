use std::sync::Arc;

use axum::extract::ws::WebSocketUpgrade;
use axum::extract::{Path, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::IntoResponse;
use axum::routing::get;
use axum::Router;
use tower_http::cors::CorsLayer;

use syncrabbit_engine::ws_handler;

use crate::pipeline_manager::PipelineManager;

pub struct WsState {
    pub pipeline_manager: Arc<PipelineManager>,
    pub base_domain: String,
}

pub fn build_ws_router(state: Arc<WsState>) -> Router {
    Router::new()
        // Production: project ID from subdomain at root URL
        // Example: wss://<project-id>.syncrabbit.live
        .route("/", get(ws_handler_subdomain))
        // Local/dev: project ID from path (ws://localhost:3001/ws/abc123)
        .route("/ws/{project_id}", get(ws_handler_path))
        .route("/health", get(health))
        .with_state(state)
        .layer(CorsLayer::permissive())
}

/// Production handler: extract project ID from Host header subdomain.
async fn ws_handler_subdomain(
    ws: WebSocketUpgrade,
    headers: HeaderMap,
    State(state): State<Arc<WsState>>,
) -> impl IntoResponse {
    let host = headers
        .get("host")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("");

    let project_id = match extract_project_id(host, &state.base_domain) {
        Some(id) => id,
        None => return StatusCode::BAD_REQUEST.into_response(),
    };

    upgrade_for_project(ws, &state, &project_id).await
}

/// Dev/local handler: extract project ID from URL path.
async fn ws_handler_path(
    ws: WebSocketUpgrade,
    State(state): State<Arc<WsState>>,
    Path(project_id): Path<String>,
) -> impl IntoResponse {
    upgrade_for_project(ws, &state, &project_id).await
}

async fn upgrade_for_project(
    ws: WebSocketUpgrade,
    state: &WsState,
    project_id: &str,
) -> axum::response::Response {
    // Accept connections for any registered project, even if the pipeline isn't running yet.
    // The pipeline will start on-demand when the first subscriber sends a Subscribe message.
    if !state.pipeline_manager.is_registered(project_id) {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    }

    let ws_state = state.pipeline_manager.get_or_create_ws_state(project_id);

    ws.on_upgrade(move |socket| ws_handler::handle_socket(socket, ws_state))
        .into_response()
}

async fn health() -> &'static str {
    "ok"
}

/// Extract project ID from subdomain.
/// "abc123.syncrabbit.live" -> Some("abc123")
/// "api.syncrabbit.live" -> None (reserved)
/// "syncrabbit.live" -> None
fn extract_project_id(host: &str, base_domain: &str) -> Option<String> {
    let host_without_port = host.split(':').next().unwrap_or(host);
    let suffix = format!(".{}", base_domain);
    if !host_without_port.ends_with(&suffix) {
        return None;
    }
    let subdomain = &host_without_port[..host_without_port.len() - suffix.len()];
    // Enforce exactly one label: <project-id>.<base_domain>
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
    use super::extract_project_id;

    #[test]
    fn extracts_project_id_from_host() {
        assert_eq!(
            extract_project_id("abc123.syncrabbit.live", "syncrabbit.live"),
            Some("abc123".to_string())
        );
    }

    #[test]
    fn rejects_reserved_subdomains() {
        assert_eq!(
            extract_project_id("api.syncrabbit.live", "syncrabbit.live"),
            None
        );
        assert_eq!(
            extract_project_id("www.syncrabbit.live", "syncrabbit.live"),
            None
        );
        assert_eq!(
            extract_project_id("app.syncrabbit.live", "syncrabbit.live"),
            None
        );
        assert_eq!(
            extract_project_id("docs.syncrabbit.live", "syncrabbit.live"),
            None
        );
    }

    #[test]
    fn rejects_root_host_and_multi_label_subdomain() {
        assert_eq!(
            extract_project_id("syncrabbit.live", "syncrabbit.live"),
            None
        );
        assert_eq!(
            extract_project_id("a.b.syncrabbit.live", "syncrabbit.live"),
            None
        );
    }
}
