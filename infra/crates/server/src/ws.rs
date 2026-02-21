use std::sync::Arc;

use axum::extract::ws::WebSocketUpgrade;
use axum::extract::State;
use axum::response::IntoResponse;

use syncrabbit_engine::ws_handler::{self, WsAppState};

use crate::state::AppState;

pub async fn ws_handler(
    ws: WebSocketUpgrade,
    State(state): State<Arc<AppState>>,
) -> impl IntoResponse {
    let ws_state = Arc::new(WsAppState {
        subscription_manager: state.subscription_manager.clone(),
        lifecycle_hook: None,
    });
    ws.on_upgrade(|socket| ws_handler::handle_socket(socket, ws_state))
}
