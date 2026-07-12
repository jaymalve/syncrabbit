use std::sync::Arc;
use std::time::Duration;

use dashmap::DashMap;
use tokio::sync::mpsc;
use tokio::task::JoinHandle;
use tokio_util::sync::CancellationToken;

use syncrabbit_core::adapter::CdcAdapter;
use syncrabbit_engine::manager::{SubscriptionManager, UsageSnapshot};
use syncrabbit_engine::ws_handler::{PipelineLifecycleHook, WsAppState};
use syncrabbit_postgres::adapter::{PostgresAdapter, PostgresConfig, StopHandle};

/// Grace period before actually stopping a pipeline after the last subscriber disconnects.
const STOP_GRACE_PERIOD: Duration = Duration::from_secs(30);

#[derive(Clone)]
pub struct DatabaseConfig {
    pub database_url: String,
    pub slot_name: String,
    pub publication_name: String,
}

pub struct DatabasePipeline {
    pub state: Arc<WsAppState>,
    stop_handle: StopHandle,
    cdc_handle: JoinHandle<()>,
    dispatch_handle: JoinHandle<()>,
}

impl DatabasePipeline {
    pub fn subscription_count(&self) -> usize {
        self.state.subscription_manager.subscription_count()
    }

    pub fn usage_snapshot(&self) -> UsageSnapshot {
        self.state.subscription_manager.usage_snapshot()
    }
}

pub struct PipelineManager {
    /// Registered database configs (DB URL, slot, publication).
    configs: DashMap<String, DatabaseConfig>,
    /// Running CDC pipelines.
    pipelines: DashMap<String, Arc<DatabasePipeline>>,
    /// Pre-created WsAppState for registered-but-idle databases.
    standby_states: DashMap<String, Arc<WsAppState>>,
    /// Cancellation tokens for pending grace-period stops.
    pending_stops: DashMap<String, CancellationToken>,
    /// Per-database mutexes to prevent concurrent start races.
    start_locks: DashMap<String, Arc<tokio::sync::Mutex<()>>>,
}

impl PipelineManager {
    pub fn new() -> Self {
        Self {
            configs: DashMap::new(),
            pipelines: DashMap::new(),
            standby_states: DashMap::new(),
            pending_stops: DashMap::new(),
            start_locks: DashMap::new(),
        }
    }

    /// Register a database's config without starting the pipeline.
    /// The pipeline will start on-demand when the first subscriber connects.
    pub fn register_database(&self, database_id: String, config: DatabaseConfig) {
        self.configs.insert(database_id, config);
    }

    /// Unregister a database: stop its pipeline (if running) and remove config.
    pub async fn unregister_database(&self, database_id: &str) {
        self.cancel_pending_stop(database_id);
        self.stop_pipeline(database_id).await;
        self.standby_states.remove(database_id);
        self.configs.remove(database_id);
    }

    /// Check if a database is registered (has config), regardless of pipeline state.
    pub fn is_registered(&self, database_id: &str) -> bool {
        self.configs.contains_key(database_id)
    }

    /// Get or create a WsAppState for a registered database.
    /// If the pipeline is running, returns its state. Otherwise creates a standby state
    /// with a lifecycle hook that will trigger pipeline start on first subscribe.
    pub fn get_or_create_ws_state(
        self: &Arc<Self>,
        database_id: &str,
    ) -> Arc<WsAppState> {
        // If pipeline is already running, return its state
        if let Some(pipeline) = self.pipelines.get(database_id) {
            return pipeline.state.clone();
        }

        // Return or create standby state with lifecycle hook
        self.standby_states
            .entry(database_id.to_string())
            .or_insert_with(|| {
                let manager = Arc::new(SubscriptionManager::new());
                let hook = Arc::new(DatabaseLifecycleHook {
                    pipeline_manager: self.clone(),
                    database_id: database_id.to_string(),
                });
                Arc::new(WsAppState {
                    subscription_manager: manager,
                    lifecycle_hook: Some(hook),
                })
            })
            .clone()
    }

    /// Start the CDC pipeline for a database. Reads config from the registry.
    /// Reuses the standby WsAppState if one exists so existing WS connections keep working.
    pub async fn start_pipeline(&self, database_id: &str) -> anyhow::Result<()> {
        // Acquire per-database lock to prevent concurrent starts
        let lock = self
            .start_locks
            .entry(database_id.to_string())
            .or_insert_with(|| Arc::new(tokio::sync::Mutex::new(())))
            .clone();
        let _guard = lock.lock().await;

        // Re-check after lock
        if self.pipelines.contains_key(database_id) {
            return Ok(());
        }

        let config = self
            .configs
            .get(database_id)
            .ok_or_else(|| anyhow::anyhow!("database not registered: {}", database_id))?
            .clone();

        // Log a masked version of the URL for debugging
        let masked = if config.database_url.len() > 30 {
            format!(
                "{}...{}",
                &config.database_url[..20],
                &config.database_url[config.database_url.len() - 10..]
            )
        } else {
            "***".to_string()
        };
        tracing::info!(database_id = %database_id, db_url = %masked, "starting pipeline");

        // Reuse standby state's SubscriptionManager if it exists
        let ws_state = self
            .standby_states
            .get(database_id)
            .map(|s| s.clone())
            .unwrap_or_else(|| {
                Arc::new(WsAppState {
                    subscription_manager: Arc::new(SubscriptionManager::new()),
                    lifecycle_hook: None,
                })
            });

        let manager = ws_state.subscription_manager.clone();

        // Create adapter
        let pg_config = PostgresConfig {
            connection_string: config.database_url,
            slot_name: config.slot_name,
            publication_name: config.publication_name,
        };
        let adapter = PostgresAdapter::new(pg_config);
        let stop_handle = adapter.stop_handle();

        // Start CDC streaming
        let (cdc_tx, mut cdc_rx) = mpsc::channel(8192);
        let did = database_id.to_string();
        let cdc_handle = tokio::spawn(async move {
            if let Err(e) = adapter.start_streaming(cdc_tx).await {
                tracing::error!(database_id = %did, "CDC adapter error: {}", e);
            }
        });

        // Dispatch loop: bridge CDC events -> subscription manager
        let mgr = manager.clone();
        let did2 = database_id.to_string();
        let dispatch_handle = tokio::spawn(async move {
            while let Some(event) = cdc_rx.recv().await {
                tracing::debug!(
                    database_id = %did2,
                    table = %event.table.name,
                    op = ?event.operation,
                    "dispatching CDC event"
                );
                mgr.dispatch(&event);
            }
            tracing::info!(database_id = %did2, "dispatch loop ended");
        });

        let pipeline = Arc::new(DatabasePipeline {
            state: ws_state,
            stop_handle,
            cdc_handle,
            dispatch_handle,
        });

        self.pipelines.insert(database_id.to_string(), pipeline);
        tracing::info!(database_id = %database_id, "pipeline started");

        Ok(())
    }

    /// Stop a running pipeline and drop its replication slot.
    pub async fn stop_pipeline(&self, database_id: &str) -> bool {
        if let Some((_, pipeline)) = self.pipelines.remove(database_id) {
            pipeline.stop_handle.stop();
            // Try to unwrap the Arc so we can await the handles
            match Arc::try_unwrap(pipeline) {
                Ok(p) => {
                    let _ = tokio::time::timeout(Duration::from_secs(5), p.cdc_handle).await;
                    p.dispatch_handle.abort();
                }
                Err(arc) => {
                    // Other references still exist (e.g. active WS sessions),
                    // just abort the tasks
                    arc.cdc_handle.abort();
                    arc.dispatch_handle.abort();
                }
            }

            // Drop the replication slot to prevent WAL accumulation
            if let Some(config) = self.configs.get(database_id) {
                if let Err(e) = syncrabbit_postgres::replication::drop_replication_slot_by_url(
                    &config.database_url,
                    &config.slot_name,
                )
                .await
                {
                    tracing::error!(
                        database_id = %database_id,
                        "failed to drop replication slot: {}", e
                    );
                }
            }

            tracing::info!(database_id = %database_id, "pipeline stopped");
            true
        } else {
            false
        }
    }

    /// Cancel any pending grace-period stop for this database.
    pub fn cancel_pending_stop(&self, database_id: &str) {
        if let Some((_, token)) = self.pending_stops.remove(database_id) {
            token.cancel();
            tracing::info!(database_id = %database_id, "cancelled pending pipeline stop");
        }
    }

    /// Schedule a pipeline stop after a grace period.
    /// If a new subscriber arrives during the grace period, the stop is cancelled.
    pub fn schedule_stop(self: &Arc<Self>, database_id: &str) {
        // Cancel any existing pending stop
        self.cancel_pending_stop(database_id);

        let token = CancellationToken::new();
        self.pending_stops
            .insert(database_id.to_string(), token.clone());

        let pm = self.clone();
        let did = database_id.to_string();

        tokio::spawn(async move {
            tokio::select! {
                _ = tokio::time::sleep(STOP_GRACE_PERIOD) => {
                    // Grace period elapsed — verify still 0 subscribers before stopping
                    let should_stop = pm
                        .get_pipeline(&did)
                        .map(|p| p.subscription_count() == 0)
                        .unwrap_or(false);

                    if should_stop {
                        tracing::info!(
                            database_id = %did,
                            "grace period elapsed with no subscribers, stopping pipeline"
                        );
                        pm.stop_pipeline(&did).await;
                    }
                    pm.pending_stops.remove(&did);
                }
                _ = token.cancelled() => {
                    tracing::debug!(database_id = %did, "stop cancelled during grace period");
                }
            }
        });
    }

    pub fn get_pipeline(&self, database_id: &str) -> Option<Arc<DatabasePipeline>> {
        self.pipelines.get(database_id).map(|r| r.value().clone())
    }

    pub fn is_running(&self, database_id: &str) -> bool {
        self.pipelines.contains_key(database_id)
    }

    pub fn pipeline_count(&self) -> usize {
        self.pipelines.len()
    }

    pub fn registered_count(&self) -> usize {
        self.configs.len()
    }

    pub async fn stop_all(&self) {
        // Cancel all pending stops
        self.pending_stops.clear();

        let keys: Vec<String> = self.pipelines.iter().map(|r| r.key().clone()).collect();
        for key in keys {
            self.stop_pipeline(&key).await;
        }
    }
}

/// Lifecycle hook that bridges the engine's subscription events to pipeline management.
struct DatabaseLifecycleHook {
    pipeline_manager: Arc<PipelineManager>,
    database_id: String,
}

#[async_trait::async_trait]
impl PipelineLifecycleHook for DatabaseLifecycleHook {
    async fn on_first_subscriber(&self) {
        // Cancel any pending grace-period stop
        self.pipeline_manager
            .cancel_pending_stop(&self.database_id);

        // Start pipeline if not already running
        if !self.pipeline_manager.is_running(&self.database_id) {
            tracing::info!(
                database_id = %self.database_id,
                "first subscriber connected, starting pipeline"
            );
            if let Err(e) = self
                .pipeline_manager
                .start_pipeline(&self.database_id)
                .await
            {
                tracing::error!(
                    database_id = %self.database_id,
                    "failed to start pipeline on demand: {}", e
                );
            }
        }
    }

    async fn on_last_subscriber(&self) {
        tracing::info!(
            database_id = %self.database_id,
            "last subscriber disconnected, scheduling stop in {}s",
            STOP_GRACE_PERIOD.as_secs()
        );
        self.pipeline_manager
            .schedule_stop(&self.database_id);
    }
}
