use syncrabbit_core::subscription::SubscriptionId;
use std::collections::HashSet;
use uuid::Uuid;

/// Per-WebSocket-connection session state.
pub struct ClientSession {
    pub id: Uuid,
    pub active_subscriptions: HashSet<SubscriptionId>,
}

impl ClientSession {
    pub fn new() -> Self {
        Self {
            id: Uuid::new_v4(),
            active_subscriptions: HashSet::new(),
        }
    }
}
