use std::sync::Arc;

use dashmap::DashMap;
use tokio::sync::mpsc;
use tokio::task::JoinHandle;

use syncrabbit_core::adapter::CdcAdapter;
use syncrabbit_engine::manager::{SubscriptionManager, UsageSnapshot};
use syncrabbit_engine::ws_handler::WsAppState;
use syncrabbit_postgres::adapter::{PostgresAdapter, PostgresConfig, StopHandle};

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
    pipelines: DashMap<String, Arc<ProjectPipeline>>,
}

impl PipelineManager {
    pub fn new() -> Self {
        Self {
            pipelines: DashMap::new(),
        }
    }

    pub async fn start_pipeline(
        &self,
        project_id: String,
        database_url: String,
        slot_name: String,
        publication_name: String,
    ) -> anyhow::Result<()> {
        // Idempotent: if already running, return Ok
        if self.pipelines.contains_key(&project_id) {
            return Ok(());
        }

        // Log a masked version of the URL for debugging
        let masked = if database_url.len() > 30 {
            format!("{}...{}", &database_url[..20], &database_url[database_url.len()-10..])
        } else {
            "***".to_string()
        };
        tracing::info!(project_id = %project_id, db_url = %masked, "starting pipeline");

        // 1. Create subscription manager and adapter
        let manager = Arc::new(SubscriptionManager::new());
        let pg_config = PostgresConfig {
            connection_string: database_url,
            slot_name,
            publication_name,
        };
        let adapter = PostgresAdapter::new(pg_config);

        // 2. Extract stop handle before moving adapter into task
        let stop_handle = adapter.stop_handle();

        // 3. Start CDC streaming
        let (cdc_tx, mut cdc_rx) = mpsc::channel(8192);
        let pid = project_id.clone();
        let cdc_handle = tokio::spawn(async move {
            if let Err(e) = adapter.start_streaming(cdc_tx).await {
                tracing::error!(project_id = %pid, "CDC adapter error: {}", e);
            }
        });

        // 4. Dispatch loop: bridge CDC events -> subscription manager
        let mgr = manager.clone();
        let pid2 = project_id.clone();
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

        // 5. Build shared state and insert
        let ws_state = Arc::new(WsAppState {
            subscription_manager: manager,
        });

        let pipeline = Arc::new(ProjectPipeline {
            state: ws_state,
            stop_handle,
            cdc_handle,
            dispatch_handle,
        });

        self.pipelines.insert(project_id.clone(), pipeline);
        tracing::info!(project_id = %project_id, "pipeline started");

        Ok(())
    }

    pub async fn stop_pipeline(&self, project_id: &str) -> bool {
        if let Some((_, pipeline)) = self.pipelines.remove(project_id) {
            pipeline.stop_handle.stop();
            // Try to unwrap the Arc so we can await the handles
            match Arc::try_unwrap(pipeline) {
                Ok(p) => {
                    let _ = tokio::time::timeout(
                        std::time::Duration::from_secs(5),
                        p.cdc_handle,
                    )
                    .await;
                    p.dispatch_handle.abort();
                }
                Err(arc) => {
                    // Other references still exist (e.g. active WS sessions),
                    // just abort the tasks
                    arc.cdc_handle.abort();
                    arc.dispatch_handle.abort();
                }
            }
            tracing::info!(project_id = %project_id, "pipeline stopped");
            true
        } else {
            false
        }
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

    pub async fn stop_all(&self) {
        let keys: Vec<String> = self.pipelines.iter().map(|r| r.key().clone()).collect();
        for key in keys {
            self.stop_pipeline(&key).await;
        }
    }
}
