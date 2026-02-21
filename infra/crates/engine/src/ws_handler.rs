use std::sync::Arc;

use axum::extract::ws::{Message, WebSocket};
use futures_util::{SinkExt, StreamExt};
use tokio::sync::mpsc;

use crate::manager::SubscriptionManager;
use crate::protocol::{ClientMessage, ServerMessage};
use crate::session::ClientSession;

/// Trait for notifying an external system about subscription lifecycle events.
/// This allows the engine (which doesn't know about pipelines) to signal
/// when subscribers arrive or depart.
#[async_trait::async_trait]
pub trait PipelineLifecycleHook: Send + Sync + 'static {
    /// Called when the first subscription is created (count went 0→1).
    /// The implementor should start the CDC pipeline.
    async fn on_first_subscriber(&self);

    /// Called when the last subscription is removed (count dropped to 0).
    /// The implementor should schedule pipeline shutdown.
    async fn on_last_subscriber(&self);
}

/// Shared state needed by the WebSocket handler.
/// Both syncrabbit-server and syncrabbit-orchestrator construct this from their own app state.
pub struct WsAppState {
    pub subscription_manager: Arc<SubscriptionManager>,
    pub lifecycle_hook: Option<Arc<dyn PipelineLifecycleHook>>,
}

pub async fn handle_socket(socket: WebSocket, state: Arc<WsAppState>) {
    let mut session = ClientSession::new();
    let session_id = session.id;

    tracing::info!(session_id = %session_id, "WebSocket connected");

    let (mut ws_sink, mut ws_stream) = socket.split();

    // Outbound channel: all tasks send ServerMessages here, one writer drains to WebSocket
    let (outbound_tx, mut outbound_rx) = mpsc::channel::<ServerMessage>(256);

    // Writer task: drains outbound channel into the WebSocket sink
    let usage_manager = state.subscription_manager.clone();
    let write_handle = tokio::spawn(async move {
        while let Some(msg) = outbound_rx.recv().await {
            let is_change_message = matches!(&msg, ServerMessage::Change { .. });
            match serde_json::to_string(&msg) {
                Ok(text) => {
                    let payload_len = text.len();
                    if ws_sink.send(Message::Text(text.into())).await.is_err() {
                        break;
                    }
                    if is_change_message {
                        usage_manager.record_delivery(payload_len);
                    }
                }
                Err(e) => {
                    tracing::error!("failed to serialize server message: {}", e);
                }
            }
        }
    });

    // Subscription forwarder handles
    let mut forwarder_handles: Vec<tokio::task::JoinHandle<()>> = Vec::new();

    // Read loop: process incoming client messages
    while let Some(Ok(msg)) = ws_stream.next().await {
        match msg {
            Message::Text(text) => {
                let client_msg: ClientMessage = match serde_json::from_str(&text) {
                    Ok(m) => m,
                    Err(e) => {
                        let _ = outbound_tx
                            .send(ServerMessage::Error {
                                request_id: None,
                                code: "PARSE_ERROR".into(),
                                message: e.to_string(),
                            })
                            .await;
                        continue;
                    }
                };

                match client_msg {
                    ClientMessage::Subscribe { request_id, table } => {
                        match state.subscription_manager.subscribe(session_id, &table) {
                            Ok((sub_id, mut rx, new_count)) => {
                                session.active_subscriptions.insert(sub_id);

                                // First subscription across all sessions — start pipeline
                                if new_count == 1 {
                                    if let Some(hook) = &state.lifecycle_hook {
                                        hook.on_first_subscriber().await;
                                    }
                                }
                                let sub_id_str = sub_id.to_string();

                                // Send subscription confirmation
                                let _ = outbound_tx
                                    .send(ServerMessage::Subscribed {
                                        request_id: request_id.clone(),
                                        subscription_id: sub_id_str.clone(),
                                    })
                                    .await;

                                // Spawn a forwarder task for this subscription
                                let tx = outbound_tx.clone();
                                let fwd_sub_id_str = sub_id_str.clone();
                                let handle = tokio::spawn(async move {
                                    loop {
                                        match rx.recv().await {
                                            Ok(event) => {
                                                let msg = ServerMessage::Change {
                                                    subscription_id: fwd_sub_id_str.clone(),
                                                    event,
                                                };
                                                if tx.send(msg).await.is_err() {
                                                    break;
                                                }
                                            }
                                            Err(
                                                tokio::sync::broadcast::error::RecvError::Lagged(
                                                    n,
                                                ),
                                            ) => {
                                                tracing::warn!(
                                                    sub_id = %fwd_sub_id_str,
                                                    lagged = n,
                                                    "subscription receiver lagged"
                                                );
                                            }
                                            Err(
                                                tokio::sync::broadcast::error::RecvError::Closed,
                                            ) => {
                                                break;
                                            }
                                        }
                                    }
                                });
                                forwarder_handles.push(handle);
                            }
                            Err(e) => {
                                let _ = outbound_tx
                                    .send(ServerMessage::Error {
                                        request_id: Some(request_id),
                                        code: "SUBSCRIBE_ERROR".into(),
                                        message: e.to_string(),
                                    })
                                    .await;
                            }
                        }
                    }
                    ClientMessage::Unsubscribe { subscription_id } => {
                        if let Ok(sub_id) = subscription_id.parse::<uuid::Uuid>() {
                            session.active_subscriptions.remove(&sub_id);
                            let remaining = state.subscription_manager.unsubscribe(&sub_id);
                            if remaining == 0 {
                                if let Some(hook) = &state.lifecycle_hook {
                                    hook.on_last_subscriber().await;
                                }
                            }
                        }
                    }
                    ClientMessage::Ping => {
                        let _ = outbound_tx.send(ServerMessage::Pong).await;
                    }
                }
            }
            Message::Close(_) => break,
            _ => {}
        }
    }

    // Cleanup: abort all forwarder tasks and remove session subscriptions
    for handle in forwarder_handles {
        handle.abort();
    }
    let (_, remaining) = state.subscription_manager.remove_session(&session_id);
    if remaining == 0 {
        if let Some(hook) = &state.lifecycle_hook {
            hook.on_last_subscriber().await;
        }
    }

    // Drop outbound_tx to signal the writer task to stop
    drop(outbound_tx);
    let _ = write_handle.await;

    tracing::info!(session_id = %session_id, "WebSocket disconnected");
}
