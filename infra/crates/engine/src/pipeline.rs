use std::sync::Arc;
use std::time::Duration;

use dashmap::DashMap;
use tokio::sync::mpsc;
use tokio::task::JoinHandle;
use tokio_util::sync::CancellationToken;

use syncrabbit_core::adapter::{AdapterFactory, CdcAdapter, DatabaseConfig};
use syncrabbit_core::error::{Result, SyncRabbitError};

use crate::manager::{SubscriptionManager, UsageSnapshot};
use crate::ws_handler::{PipelineLifecycleHook, WsAppState};

/// Grace period before actually stopping a pipeline after the last subscriber disconnects.
const STOP_GRACE_PERIOD: Duration = Duration::from_secs(30);

pub struct DatabasePipeline {
    pub state: Arc<WsAppState>,
    adapter: Arc<dyn CdcAdapter>,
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

/// Runs one CDC pipeline per registered database, starting them on demand and
/// stopping them after a grace period with no subscribers.
///
/// Source-agnostic: pipelines are built through an `AdapterFactory`, so the
/// engine never names a concrete database.
pub struct PipelineManager {
    adapter_factory: Arc<dyn AdapterFactory>,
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
    pub fn new(adapter_factory: Arc<dyn AdapterFactory>) -> Self {
        Self {
            adapter_factory,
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
    pub fn get_or_create_ws_state(self: &Arc<Self>, database_id: &str) -> Arc<WsAppState> {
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
    pub async fn start_pipeline(&self, database_id: &str) -> Result<()> {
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
            .ok_or_else(|| {
                SyncRabbitError::Internal(format!("database not registered: {}", database_id))
            })?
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
        let adapter = self.adapter_factory.create(&config)?;

        // Start CDC streaming
        let (cdc_tx, mut cdc_rx) = mpsc::channel(8192);
        let streaming_adapter = adapter.clone();
        let did = database_id.to_string();
        let cdc_handle = tokio::spawn(async move {
            if let Err(e) = streaming_adapter.start_streaming(cdc_tx).await {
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
            adapter,
            cdc_handle,
            dispatch_handle,
        });

        self.pipelines.insert(database_id.to_string(), pipeline);
        tracing::info!(database_id = %database_id, "pipeline started");

        Ok(())
    }

    /// Stop a running pipeline and release its source-side resources
    /// (for Postgres, the replication slot).
    pub async fn stop_pipeline(&self, database_id: &str) -> bool {
        let Some((_, pipeline)) = self.pipelines.remove(database_id) else {
            return false;
        };

        let _ = pipeline.adapter.stop().await;

        // Release the replication slot before dropping the adapter — an
        // unconsumed slot pins WAL on the source until its disk fills.
        if let Err(e) = pipeline.adapter.teardown().await {
            tracing::error!(
                database_id = %database_id,
                "adapter teardown failed: {}", e
            );
        }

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

        tracing::info!(database_id = %database_id, "pipeline stopped");
        true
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
        self.pipeline_manager.cancel_pending_stop(&self.database_id);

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
        self.pipeline_manager.schedule_stop(&self.database_id);
    }
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::{AtomicBool, Ordering};

    use syncrabbit_core::adapter::PreflightResult;
    use syncrabbit_core::event::CdcEvent;

    use super::*;

    #[derive(Default)]
    struct MockAdapter {
        stopped: AtomicBool,
        torn_down: AtomicBool,
    }

    #[async_trait::async_trait]
    impl CdcAdapter for MockAdapter {
        fn name(&self) -> &str {
            "mock"
        }

        async fn preflight_check(&self) -> Result<Vec<PreflightResult>> {
            Ok(vec![])
        }

        async fn start_streaming(&self, _tx: mpsc::Sender<CdcEvent>) -> Result<()> {
            Ok(())
        }

        async fn acknowledge(&self, _lsn: u64) -> Result<()> {
            Ok(())
        }

        async fn stop(&self) -> Result<()> {
            self.stopped.store(true, Ordering::SeqCst);
            Ok(())
        }

        async fn teardown(&self) -> Result<()> {
            self.torn_down.store(true, Ordering::SeqCst);
            Ok(())
        }
    }

    /// Hands out the same adapter every time so tests can inspect it afterwards.
    struct MockFactory(Arc<MockAdapter>);

    impl AdapterFactory for MockFactory {
        fn create(&self, _config: &DatabaseConfig) -> Result<Arc<dyn CdcAdapter>> {
            Ok(self.0.clone())
        }
    }

    fn config() -> DatabaseConfig {
        DatabaseConfig {
            database_url: "postgres://localhost/test".to_string(),
            slot_name: "test_slot".to_string(),
            publication_name: "test_pub".to_string(),
        }
    }

    fn manager() -> (Arc<PipelineManager>, Arc<MockAdapter>) {
        let adapter = Arc::new(MockAdapter::default());
        let pm = Arc::new(PipelineManager::new(Arc::new(MockFactory(adapter.clone()))));
        (pm, adapter)
    }

    #[tokio::test]
    async fn registers_many_databases_independently() {
        let (pm, _) = manager();
        pm.register_database("tenant_a".into(), config());
        pm.register_database("tenant_b".into(), config());

        assert!(pm.is_registered("tenant_a"));
        assert!(pm.is_registered("tenant_b"));
        assert!(!pm.is_registered("tenant_c"));
        assert_eq!(pm.registered_count(), 2);
    }

    #[tokio::test]
    async fn start_pipeline_requires_registration() {
        let (pm, _) = manager();
        assert!(pm.start_pipeline("unknown").await.is_err());
    }

    #[tokio::test]
    async fn stop_pipeline_tears_down_the_source_slot() {
        let (pm, adapter) = manager();
        pm.register_database("tenant_a".into(), config());
        pm.start_pipeline("tenant_a").await.unwrap();
        assert!(pm.is_running("tenant_a"));

        assert!(pm.stop_pipeline("tenant_a").await);

        assert!(!pm.is_running("tenant_a"));
        assert!(adapter.stopped.load(Ordering::SeqCst));
        // Leaving the slot behind would pin WAL on the source database (#18).
        assert!(adapter.torn_down.load(Ordering::SeqCst));
    }

    #[tokio::test]
    async fn unregister_drops_the_slot_and_the_config() {
        let (pm, adapter) = manager();
        pm.register_database("tenant_a".into(), config());
        pm.start_pipeline("tenant_a").await.unwrap();

        pm.unregister_database("tenant_a").await;

        assert!(!pm.is_registered("tenant_a"));
        assert!(!pm.is_running("tenant_a"));
        assert!(adapter.torn_down.load(Ordering::SeqCst));
    }

    #[tokio::test]
    async fn each_database_gets_its_own_subscription_state() {
        let (pm, _) = manager();
        pm.register_database("tenant_a".into(), config());
        pm.register_database("tenant_b".into(), config());

        let a = pm.get_or_create_ws_state("tenant_a");
        let b = pm.get_or_create_ws_state("tenant_b");

        // Separate SubscriptionManagers means a change in one database can never
        // fan out to a subscriber of another — isolation is structural, not filtered.
        assert!(!Arc::ptr_eq(&a.subscription_manager, &b.subscription_manager));
        assert!(Arc::ptr_eq(
            &a.subscription_manager,
            &pm.get_or_create_ws_state("tenant_a").subscription_manager
        ));
    }
}
