use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use tokio::sync::mpsc;

use crate::error::Result;
use crate::event::CdcEvent;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PreflightResult {
    pub check_name: String,
    pub passed: bool,
    pub message: String,
}

#[async_trait]
pub trait CdcAdapter: Send + Sync + 'static {
    /// Human-readable name for this adapter (e.g. "postgres", "mysql").
    fn name(&self) -> &str;

    /// Run preflight checks (permissions, configuration).
    async fn preflight_check(&self) -> Result<Vec<PreflightResult>>;

    /// Start streaming CDC events into the provided channel.
    /// Runs until the sender is dropped or an error occurs.
    async fn start_streaming(&self, tx: mpsc::Sender<CdcEvent>) -> Result<()>;

    /// Acknowledge processing up to the given LSN.
    async fn acknowledge(&self, lsn: u64) -> Result<()>;

    /// Gracefully stop streaming.
    async fn stop(&self) -> Result<()>;
}
