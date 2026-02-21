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
pub struct ProjectConfig {
    pub database_url: String,
    pub slot_name: String,
    pub publication_name: String,
}

pub struct ProjectPipeline {
    pub state: Arc<WsAppState>,
    stop_handle: StopHandle,
    cdc_handle: JoinHandle<()>,
    dispatch_handle: JoinHandle<()>,
}

impl ProjectPipeline {
    pub fn subscription_count(&self) -> usize {
        self.state.subscription_manager.subscription_count()
    }

    pub fn usage_snapshot(&self) -> UsageSnapshot {
        self.state.subscription_manager.usage_snapshot()
    }
}

pub struct PipelineManager {
    /// Registered project configs (DB URL, slot, publication).
    configs: DashMap<String, ProjectConfig>,
    /// Running CDC pipelines.
    pipelines: DashMap<String, Arc<ProjectPipeline>>,
    /// Pre-created WsAppState for registered-but-idle projects.
    standby_states: DashMap<String, Arc<WsAppState>>,
    /// Cancellation tokens for pending grace-period stops.
    pending_stops: DashMap<String, CancellationToken>,
    /// Per-project mutexes to prevent concurrent start races.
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

    /// Register a project's config without starting the pipeline.
    /// The pipeline will start on-demand when the first subscriber connects.
    pub fn register_project(&self, project_id: String, config: ProjectConfig) {
        self.configs.insert(project_id, config);
    }

    /// Unregister a project: stop its pipeline (if running) and remove config.
    pub async fn unregister_project(&self, project_id: &str) {
        self.cancel_pending_stop(project_id);
        self.stop_pipeline(project_id).await;
        self.standby_states.remove(project_id);
        self.configs.remove(project_id);
    }

    /// Check if a project is registered (has config), regardless of pipeline state.
    pub fn is_registered(&self, project_id: &str) -> bool {
        self.configs.contains_key(project_id)
    }

    /// Get or create a WsAppState for a registered project.
    /// If the pipeline is running, returns its state. Otherwise creates a standby state
    /// with a lifecycle hook that will trigger pipeline start on first subscribe.
    pub fn get_or_create_ws_state(
        self: &Arc<Self>,
        project_id: &str,
    ) -> Arc<WsAppState> {
        // If pipeline is already running, return its state
        if let Some(pipeline) = self.pipelines.get(project_id) {
            return pipeline.state.clone();
        }

        // Return or create standby state with lifecycle hook
        self.standby_states
            .entry(project_id.to_string())
            .or_insert_with(|| {
                let manager = Arc::new(SubscriptionManager::new());
                let hook = Arc::new(ProjectLifecycleHook {
                    pipeline_manager: self.clone(),
                    project_id: project_id.to_string(),
                });
                Arc::new(WsAppState {
                    subscription_manager: manager,
                    lifecycle_hook: Some(hook),
                })
            })
            .clone()
    }

    /// Start the CDC pipeline for a project. Reads config from the registry.
    /// Reuses the standby WsAppState if one exists so existing WS connections keep working.
    pub async fn start_pipeline(&self, project_id: &str) -> anyhow::Result<()> {
        // Acquire per-project lock to prevent concurrent starts
        let lock = self
            .start_locks
            .entry(project_id.to_string())
            .or_insert_with(|| Arc::new(tokio::sync::Mutex::new(())))
            .clone();
        let _guard = lock.lock().await;

        // Re-check after lock
        if self.pipelines.contains_key(project_id) {
            return Ok(());
        }

        let config = self
            .configs
            .get(project_id)
            .ok_or_else(|| anyhow::anyhow!("project not registered: {}", project_id))?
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
        tracing::info!(project_id = %project_id, db_url = %masked, "starting pipeline");

        // Reuse standby state's SubscriptionManager if it exists
        let ws_state = self
            .standby_states
            .get(project_id)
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
        let pid = project_id.to_string();
        let cdc_handle = tokio::spawn(async move {
            if let Err(e) = adapter.start_streaming(cdc_tx).await {
                tracing::error!(project_id = %pid, "CDC adapter error: {}", e);
            }
        });

        // Dispatch loop: bridge CDC events -> subscription manager
        let mgr = manager.clone();
        let pid2 = project_id.to_string();
        let dispatch_handle = tokio::spawn(async move {
            while let Some(event) = cdc_rx.recv().await {
                tracing::debug!(
                    project_id = %pid2,
                    table = %event.table.name,
                    op = ?event.operation,
                    "dispatching CDC event"
                );
                mgr.dispatch(&event);
            }
            tracing::info!(project_id = %pid2, "dispatch loop ended");
        });

        let pipeline = Arc::new(ProjectPipeline {
            state: ws_state,
            stop_handle,
            cdc_handle,
            dispatch_handle,
        });

        self.pipelines.insert(project_id.to_string(), pipeline);
        tracing::info!(project_id = %project_id, "pipeline started");

        Ok(())
    }

    /// Stop a running pipeline and drop its replication slot.
    pub async fn stop_pipeline(&self, project_id: &str) -> bool {
        if let Some((_, pipeline)) = self.pipelines.remove(project_id) {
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
            if let Some(config) = self.configs.get(project_id) {
                if let Err(e) = syncrabbit_postgres::replication::drop_replication_slot_by_url(
                    &config.database_url,
                    &config.slot_name,
                )
                .await
                {
                    tracing::error!(
                        project_id = %project_id,
                        "failed to drop replication slot: {}", e
                    );
                }
            }

            tracing::info!(project_id = %project_id, "pipeline stopped");
            true
        } else {
            false
        }
    }

    /// Cancel any pending grace-period stop for this project.
    pub fn cancel_pending_stop(&self, project_id: &str) {
        if let Some((_, token)) = self.pending_stops.remove(project_id) {
            token.cancel();
            tracing::info!(project_id = %project_id, "cancelled pending pipeline stop");
        }
    }

    /// Schedule a pipeline stop after a grace period.
    /// If a new subscriber arrives during the grace period, the stop is cancelled.
    pub fn schedule_stop(self: &Arc<Self>, project_id: &str) {
        // Cancel any existing pending stop
        self.cancel_pending_stop(project_id);

        let token = CancellationToken::new();
        self.pending_stops
            .insert(project_id.to_string(), token.clone());

        let pm = self.clone();
        let pid = project_id.to_string();

        tokio::spawn(async move {
            tokio::select! {
                _ = tokio::time::sleep(STOP_GRACE_PERIOD) => {
                    // Grace period elapsed — verify still 0 subscribers before stopping
                    let should_stop = pm
                        .get_pipeline(&pid)
                        .map(|p| p.subscription_count() == 0)
                        .unwrap_or(false);

                    if should_stop {
                        tracing::info!(
                            project_id = %pid,
                            "grace period elapsed with no subscribers, stopping pipeline"
                        );
                        pm.stop_pipeline(&pid).await;
                    }
                    pm.pending_stops.remove(&pid);
                }
                _ = token.cancelled() => {
                    tracing::debug!(project_id = %pid, "stop cancelled during grace period");
                }
            }
        });
    }

    pub fn get_pipeline(&self, project_id: &str) -> Option<Arc<ProjectPipeline>> {
        self.pipelines.get(project_id).map(|r| r.value().clone())
    }

    pub fn is_running(&self, project_id: &str) -> bool {
        self.pipelines.contains_key(project_id)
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
struct ProjectLifecycleHook {
    pipeline_manager: Arc<PipelineManager>,
    project_id: String,
}

#[async_trait::async_trait]
impl PipelineLifecycleHook for ProjectLifecycleHook {
    async fn on_first_subscriber(&self) {
        // Cancel any pending grace-period stop
        self.pipeline_manager
            .cancel_pending_stop(&self.project_id);

        // Start pipeline if not already running
        if !self.pipeline_manager.is_running(&self.project_id) {
            tracing::info!(
                project_id = %self.project_id,
                "first subscriber connected, starting pipeline"
            );
            if let Err(e) = self
                .pipeline_manager
                .start_pipeline(&self.project_id)
                .await
            {
                tracing::error!(
                    project_id = %self.project_id,
                    "failed to start pipeline on demand: {}", e
                );
            }
        }
    }

    async fn on_last_subscriber(&self) {
        tracing::info!(
            project_id = %self.project_id,
            "last subscriber disconnected, scheduling stop in {}s",
            STOP_GRACE_PERIOD.as_secs()
        );
        self.pipeline_manager
            .schedule_stop(&self.project_id);
    }
}
