use chrono::{DateTime, Utc};

pub type SubscriptionId = uuid::Uuid;
pub type SessionId = uuid::Uuid;

#[derive(Debug, Clone)]
pub struct Subscription {
    pub id: SubscriptionId,
    pub session_id: SessionId,
    pub table: String,
    pub created_at: DateTime<Utc>,
}
