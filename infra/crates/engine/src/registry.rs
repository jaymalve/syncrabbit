use dashmap::DashMap;
use syncrabbit_core::subscription::{SessionId, Subscription, SubscriptionId};

/// Thread-safe registry of all active subscriptions.
pub struct SubscriptionRegistry {
    /// SubscriptionId -> Subscription
    subscriptions: DashMap<SubscriptionId, Subscription>,
    /// SessionId -> list of SubscriptionIds (for cleanup on disconnect)
    session_subs: DashMap<SessionId, Vec<SubscriptionId>>,
}

impl SubscriptionRegistry {
    pub fn new() -> Self {
        Self {
            subscriptions: DashMap::new(),
            session_subs: DashMap::new(),
        }
    }

    pub fn insert(&self, sub: Subscription) {
        let session_id = sub.session_id;
        let sub_id = sub.id;
        self.subscriptions.insert(sub_id, sub);
        self.session_subs
            .entry(session_id)
            .or_default()
            .push(sub_id);
    }

    pub fn remove(&self, sub_id: &SubscriptionId) -> Option<Subscription> {
        if let Some((_, sub)) = self.subscriptions.remove(sub_id) {
            // Clean up session index
            if let Some(mut subs) = self.session_subs.get_mut(&sub.session_id) {
                subs.retain(|id| id != sub_id);
            }
            Some(sub)
        } else {
            None
        }
    }

    /// Remove all subscriptions for a session. Returns the removed subscription IDs.
    pub fn remove_session(&self, session_id: &SessionId) -> Vec<SubscriptionId> {
        if let Some((_, sub_ids)) = self.session_subs.remove(session_id) {
            for id in &sub_ids {
                self.subscriptions.remove(id);
            }
            sub_ids
        } else {
            Vec::new()
        }
    }

    pub fn get(&self, sub_id: &SubscriptionId) -> Option<Subscription> {
        self.subscriptions.get(sub_id).map(|r| r.clone())
    }

    pub fn subscriptions(&self) -> &DashMap<SubscriptionId, Subscription> {
        &self.subscriptions
    }

    pub fn count(&self) -> usize {
        self.subscriptions.len()
    }
}
