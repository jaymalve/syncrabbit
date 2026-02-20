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
        // Production: project ID from subdomain
        .route("/ws", get(ws_handler_subdomain))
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
    let pipeline = match state.pipeline_manager.get_pipeline(project_id) {
        Some(p) => p,
        None => return StatusCode::SERVICE_UNAVAILABLE.into_response(),
    };

    ws.on_upgrade(move |socket| ws_handler::handle_socket(socket, pipeline.state.clone()))
        .into_response()
}

async fn health() -> &'static str {
    "ok"
}

/// Extract project ID from subdomain.
/// "abc123.syncrabbit.io" -> Some("abc123")
/// "api.syncrabbit.io" -> None (reserved)
/// "syncrabbit.io" -> None
fn extract_project_id(host: &str, base_domain: &str) -> Option<String> {
    let host_without_port = host.split(':').next().unwrap_or(host);
    let suffix = format!(".{}", base_domain);
    if !host_without_port.ends_with(&suffix) {
        return None;
    }
    let subdomain = &host_without_port[..host_without_port.len() - suffix.len()];
    if subdomain.is_empty() || subdomain == "api" || subdomain == "www" {
        return None;
    }
    Some(subdomain.to_string())
}
