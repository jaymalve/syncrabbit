use std::sync::Arc;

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

/// Connection details for one database the engine streams from.
///
/// `slot_name` and `publication_name` are Postgres concepts; adapters for
/// sources without them may ignore both.
#[derive(Debug, Clone)]
pub struct DatabaseConfig {
    pub database_url: String,
    pub slot_name: String,
    pub publication_name: String,
}

/// Builds adapters from a `DatabaseConfig`.
///
/// This is what keeps the engine source-agnostic: it manages pipelines over
/// `dyn CdcAdapter` and never names a concrete database. Binaries pick the
/// implementation (today only `PostgresAdapterFactory`).
pub trait AdapterFactory: Send + Sync + 'static {
    fn create(&self, config: &DatabaseConfig) -> Result<Arc<dyn CdcAdapter>>;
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

    /// Release resources this adapter holds on the *source* system — for
    /// Postgres, the replication slot. A slot nobody consumes retains WAL on
    /// the source until its disk fills, so failing to do this on unregister
    /// takes down the customer's database, not ours (see #18).
    async fn teardown(&self) -> Result<()> {
        Ok(())
    }
}
