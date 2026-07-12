mod admin;
mod config;
mod crypto;
mod ws;

use std::sync::Arc;

use clap::Parser;
use tokio::signal;

use crate::config::Config;
use crate::crypto::Decryptor;
use syncrabbit_engine::pipeline::PipelineManager;
use syncrabbit_postgres::adapter::PostgresAdapterFactory;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| {
                "syncrabbit_orchestrator=info,syncrabbit_postgres=info,syncrabbit_engine=info".into()
            }),
        )
        .init();

    let config = Config::parse();
    let decryptor = Decryptor::from_base64(&config.encryption_key)?;
    let pipeline_manager = Arc::new(PipelineManager::new(Arc::new(PostgresAdapterFactory)));

    // Admin API state
    let admin_state = Arc::new(admin::AdminState {
        pipeline_manager: pipeline_manager.clone(),
        decryptor: Arc::new(decryptor),
        admin_secret: config.admin_secret.clone(),
        base_domain: config.base_domain.clone(),
    });

    // WebSocket state
    let ws_state = Arc::new(ws::WsState {
        pipeline_manager: pipeline_manager.clone(),
        base_domain: config.base_domain.clone(),
    });

    // Build routers
    let admin_app = admin::build_admin_router(admin_state);
    let ws_app = ws::build_ws_router(ws_state);

    // Bind listeners
    let admin_listener = tokio::net::TcpListener::bind(&config.admin_listen).await?;
    let ws_listener = tokio::net::TcpListener::bind(&config.ws_listen).await?;

    tracing::info!("admin API listening on {}", config.admin_listen);
    tracing::info!("WebSocket server listening on {}", config.ws_listen);

    // Run both servers with graceful shutdown
    let pm = pipeline_manager.clone();
    tokio::select! {
        result = axum::serve(admin_listener, admin_app) => {
            if let Err(e) = result {
                tracing::error!("admin server error: {}", e);
            }
        }
        result = axum::serve(ws_listener, ws_app) => {
            if let Err(e) = result {
                tracing::error!("ws server error: {}", e);
            }
        }
        _ = signal::ctrl_c() => {
            tracing::info!("shutdown signal received");
        }
    }

    // Graceful shutdown: stop all pipelines
    tracing::info!("stopping all pipelines...");
    pm.stop_all().await;
    tracing::info!("shutdown complete");

    Ok(())
}
