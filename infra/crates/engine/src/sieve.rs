use dashmap::DashMap;
use syncrabbit_core::event::CdcEvent;
use syncrabbit_core::subscription::{Subscription, SubscriptionId};

/// The Sieve matches incoming CDC events against active subscriptions by table name.
///
/// O(1) lookup: uses a hash map from "schema.table" to subscription IDs.
pub struct Sieve {
    /// "schema.table" -> list of SubscriptionIds watching that table
    table_index: DashMap<String, Vec<SubscriptionId>>,
}

impl Sieve {
    pub fn new() -> Self {
        Self {
            table_index: DashMap::new(),
        }
    }

    /// Register a subscription in the sieve index.
    pub fn register(&self, sub: &Subscription) {
        let key = Self::table_key(&sub.table);
        self.table_index.entry(key).or_default().push(sub.id);
    }

    /// Unregister a subscription from the sieve index.
    pub fn unregister(&self, sub: &Subscription) {
        let key = Self::table_key(&sub.table);
        if let Some(mut ids) = self.table_index.get_mut(&key) {
            ids.retain(|id| *id != sub.id);
        }
    }

    /// Match a CDC event against all registered subscriptions.
    /// Returns the IDs of subscriptions that should receive this event.
    pub fn match_event(&self, event: &CdcEvent) -> Vec<SubscriptionId> {
        let table_key = format!("{}.{}", event.table.schema, event.table.name);

        match self.table_index.get(&table_key) {
            Some(ids) => ids.clone(),
            None => vec![],
        }
    }

    /// Normalize table name to "schema.table" format.
    /// If no schema is specified, defaults to "public".
    fn table_key(table: &str) -> String {
        if table.contains('.') {
            table.to_string()
        } else {
            format!("public.{}", table)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::Utc;
    use syncrabbit_core::event::{CdcOp, ChangeRow, TableRef};

    fn make_sub(table: &str) -> Subscription {
        Subscription {
            id: uuid::Uuid::new_v4(),
            session_id: uuid::Uuid::new_v4(),
            table: table.to_string(),
            created_at: Utc::now(),
        }
    }

    fn make_insert_event(schema: &str, table: &str, data: ChangeRow) -> CdcEvent {
        CdcEvent {
            id: uuid::Uuid::new_v4(),
            lsn: 1,
            timestamp: Utc::now(),
            transaction_id: None,
            table: TableRef {
                schema: schema.into(),
                name: table.into(),
                relation_id: 1,
            },
            operation: CdcOp::Insert { new: data },
        }
    }

    #[test]
    fn test_table_level_match() {
        let sieve = Sieve::new();

        let sub = make_sub("users");
        sieve.register(&sub);

        let mut row = ChangeRow::new();
        row.insert("id".into(), serde_json::json!(1));

        let event = make_insert_event("public", "users", row);
        let matches = sieve.match_event(&event);
        assert_eq!(matches.len(), 1);
        assert_eq!(matches[0], sub.id);
    }

    #[test]
    fn test_no_match_different_table() {
        let sieve = Sieve::new();

        let sub = make_sub("users");
        sieve.register(&sub);

        let row = ChangeRow::new();
        let event = make_insert_event("public", "orders", row);
        let matches = sieve.match_event(&event);
        assert!(matches.is_empty());
    }

    #[test]
    fn test_schema_qualified_table() {
        let sieve = Sieve::new();

        let sub = make_sub("myschema.users");
        sieve.register(&sub);

        let mut row = ChangeRow::new();
        row.insert("id".into(), serde_json::json!(1));

        let event = make_insert_event("myschema", "users", row.clone());
        assert_eq!(sieve.match_event(&event).len(), 1);

        // Should not match different schema
        let event = make_insert_event("public", "users", row);
        assert!(sieve.match_event(&event).is_empty());
    }

    #[test]
    fn test_multiple_subscriptions_same_table() {
        let sieve = Sieve::new();

        let sub1 = make_sub("users");
        let sub2 = make_sub("users");
        sieve.register(&sub1);
        sieve.register(&sub2);

        let mut row = ChangeRow::new();
        row.insert("id".into(), serde_json::json!(1));

        let event = make_insert_event("public", "users", row);
        let matches = sieve.match_event(&event);
        assert_eq!(matches.len(), 2);
    }

    #[test]
    fn test_unregister() {
        let sieve = Sieve::new();

        let sub = make_sub("users");
        sieve.register(&sub);
        sieve.unregister(&sub);

        let row = ChangeRow::new();
        let event = make_insert_event("public", "users", row);
        let matches = sieve.match_event(&event);
        assert!(matches.is_empty());
    }
}
