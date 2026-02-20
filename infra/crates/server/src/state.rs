use std::sync::Arc;

use syncrabbit_engine::manager::SubscriptionManager;

use crate::config::ServerConfig;

pub struct AppState {
    pub subscription_manager: Arc<SubscriptionManager>,
    pub config: ServerConfig,
}
