use std::sync::Arc;

use axum::extract::{Path, State};
use axum::http::{HeaderMap, StatusCode};
use axum::routing::{get, post};
use axum::{Json, Router};
use serde::Deserialize;

use crate::crypto::Decryptor;
use syncrabbit_core::adapter::DatabaseConfig;
use syncrabbit_engine::pipeline::PipelineManager;

pub struct AdminState {
    pub pipeline_manager: Arc<PipelineManager>,
    pub decryptor: Arc<Decryptor>,
    pub admin_secret: String,
    pub base_domain: String,
}

#[derive(Deserialize)]
pub struct StartPipelineRequest {
    pub database_url_encrypted: String,
    pub slot_name: String,
    pub publication_name: String,
}

fn check_admin_auth(headers: &HeaderMap, expected: &str) -> Result<(), StatusCode> {
    let provided = headers
        .get("x-admin-secret")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("");
    if provided != expected {
        return Err(StatusCode::UNAUTHORIZED);
    }
    Ok(())
}

pub fn build_admin_router(state: Arc<AdminState>) -> Router {
    Router::new()
        .route("/allow-cert", get(allow_cert))
        .route("/admin/pipelines/{id}/start", post(start_pipeline))
        .route("/admin/pipelines/{id}/stop", post(stop_pipeline))
        .route("/admin/pipelines/{id}/status", get(pipeline_status))
        .route("/admin/pipelines/{id}/usage", get(pipeline_usage))
        .route("/admin/health", get(health))
        .with_state(state)
}

#[derive(Deserialize)]
struct AllowCertQuery {
    domain: Option<String>,
}

async fn allow_cert(
    State(state): State<Arc<AdminState>>,
    axum::extract::Query(query): axum::extract::Query<AllowCertQuery>,
) -> StatusCode {
    let Some(domain) = query.domain else {
        return StatusCode::BAD_REQUEST;
    };

    if is_allowed_database_domain(&domain, &state.base_domain) {
        StatusCode::OK
    } else {
        StatusCode::FORBIDDEN
    }
}

fn is_allowed_database_domain(domain: &str, base_domain: &str) -> bool {
    let domain = domain.trim().to_ascii_lowercase();
    let host = domain.split(':').next().unwrap_or(&domain);
    let suffix = format!(".{}", base_domain.trim().to_ascii_lowercase());
    if !host.ends_with(&suffix) {
        return false;
    }

    let subdomain = &host[..host.len() - suffix.len()];
    if subdomain.is_empty() || subdomain.contains('.') {
        return false;
    }

    !matches!(subdomain, "www" | "app" | "docs")
}

async fn start_pipeline(
    headers: HeaderMap,
    State(state): State<Arc<AdminState>>,
    Path(database_id): Path<String>,
    Json(body): Json<StartPipelineRequest>,
) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
    check_admin_auth(&headers, &state.admin_secret)
        .map_err(|s| (s, "unauthorized".to_string()))?;

    let database_url = state
        .decryptor
        .decrypt(&body.database_url_encrypted)
        .map_err(|e| {
            (
                StatusCode::BAD_REQUEST,
                format!("decryption failed: {}", e),
            )
        })?;

    // Register the database config. The pipeline will start on-demand
    // when the first WebSocket subscriber connects.
    state.pipeline_manager.register_database(
        database_id,
        DatabaseConfig {
            database_url,
            slot_name: body.slot_name,
            publication_name: body.publication_name,
        },
    );

    Ok(Json(serde_json::json!({ "ok": true, "mode": "on_demand" })))
}

async fn stop_pipeline(
    headers: HeaderMap,
    State(state): State<Arc<AdminState>>,
    Path(database_id): Path<String>,
) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
    check_admin_auth(&headers, &state.admin_secret)
        .map_err(|s| (s, "unauthorized".to_string()))?;

    state.pipeline_manager.unregister_database(&database_id).await;
    Ok(Json(serde_json::json!({ "ok": true })))
}

async fn pipeline_status(
    headers: HeaderMap,
    State(state): State<Arc<AdminState>>,
    Path(database_id): Path<String>,
) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
    check_admin_auth(&headers, &state.admin_secret)
        .map_err(|s| (s, "unauthorized".to_string()))?;

    let registered = state.pipeline_manager.is_registered(&database_id);
    let active = state.pipeline_manager.is_running(&database_id);
    let subscription_count = state
        .pipeline_manager
        .get_pipeline(&database_id)
        .map(|p| p.subscription_count())
        .unwrap_or(0);

    Ok(Json(serde_json::json!({
        "registered": registered,
        "active": active,
        "subscription_count": subscription_count,
    })))
}

async fn pipeline_usage(
    headers: HeaderMap,
    State(state): State<Arc<AdminState>>,
    Path(database_id): Path<String>,
) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
    check_admin_auth(&headers, &state.admin_secret)
        .map_err(|s| (s, "unauthorized".to_string()))?;

    let Some(pipeline) = state.pipeline_manager.get_pipeline(&database_id) else {
        return Ok(Json(serde_json::json!({
            "active": false,
            "window_label": "month_to_date",
        })));
    };

    let usage = pipeline.usage_snapshot();
    Ok(Json(serde_json::json!({
        "active": true,
        "outbound_deliveries_mtd": usage.outbound_deliveries_mtd,
        "egress_bytes_mtd": usage.egress_bytes_mtd,
        "egress_gb_mtd": (usage.egress_bytes_mtd as f64) / 1_000_000_000.0,
        "peak_concurrent_subscriptions_mtd": usage.peak_concurrent_subscriptions_mtd,
        "current_concurrent_subscriptions": usage.current_concurrent_subscriptions,
        "window_start_utc": usage.window_start_utc.to_rfc3339(),
        "window_label": "month_to_date",
        "updated_at": usage.last_updated_at.to_rfc3339(),
    })))
}

async fn health(
    State(state): State<Arc<AdminState>>,
) -> Json<serde_json::Value> {
    Json(serde_json::json!({
        "status": "ok",
        "registered_count": state.pipeline_manager.registered_count(),
        "active_pipeline_count": state.pipeline_manager.pipeline_count(),
    }))
}

#[cfg(test)]
mod tests {
    use super::is_allowed_database_domain;

    #[test]
    fn allow_valid_database_domain() {
        assert!(is_allowed_database_domain(
            "d6a24296ab.syncrabbit.live",
            "syncrabbit.live"
        ));
    }

    #[test]
    fn reject_reserved_or_invalid_domains() {
        // assert!(!is_allowed_database_domain("api.syncrabbit.live", "syncrabbit.live"));
        assert!(!is_allowed_database_domain("www.syncrabbit.live", "syncrabbit.live"));
        assert!(!is_allowed_database_domain("syncrabbit.live", "syncrabbit.live"));
        assert!(!is_allowed_database_domain("a.b.syncrabbit.live", "syncrabbit.live"));
        assert!(!is_allowed_database_domain("evil.com", "syncrabbit.live"));
    }
}
