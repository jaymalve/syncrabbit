use syncrabbit_core::event::CdcEvent;
use serde::{Deserialize, Serialize};

/// Messages from client -> server.
#[derive(Debug, Deserialize)]
#[serde(tag = "type")]
pub enum ClientMessage {
    #[serde(rename = "subscribe")]
    Subscribe {
        request_id: String,
        table: String,
    },
    #[serde(rename = "unsubscribe")]
    Unsubscribe {
        subscription_id: String,
    },
    #[serde(rename = "ping")]
    Ping,
}

/// Messages from server -> client.
#[derive(Debug, Serialize)]
#[serde(tag = "type")]
pub enum ServerMessage {
    #[serde(rename = "subscribed")]
    Subscribed {
        request_id: String,
        subscription_id: String,
    },
    #[serde(rename = "change")]
    Change {
        subscription_id: String,
        event: CdcEvent,
    },
    #[serde(rename = "error")]
    Error {
        request_id: Option<String>,
        code: String,
        message: String,
    },
    #[serde(rename = "pong")]
    Pong,
}
