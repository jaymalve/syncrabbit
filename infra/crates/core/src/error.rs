use thiserror::Error;

#[derive(Error, Debug)]
pub enum SyncRabbitError {
    #[error("adapter error: {0}")]
    Adapter(String),

    #[error("connection failed: {0}")]
    Connection(String),

    #[error("WAL parsing error at offset {offset}: {message}")]
    WalParse { offset: usize, message: String },

    #[error("query parse error: {0}")]
    QueryParse(String),

    #[error("subscription not found: {0}")]
    SubscriptionNotFound(String),

    #[error("preflight check failed: {check}: {reason}")]
    PreflightFailed { check: String, reason: String },

    #[error("websocket error: {0}")]
    WebSocket(String),

    #[error("internal: {0}")]
    Internal(String),
}

pub type Result<T> = std::result::Result<T, SyncRabbitError>;
