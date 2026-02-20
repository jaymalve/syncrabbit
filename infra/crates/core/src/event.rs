use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::Value as JsonValue;

/// A row represented as column_name -> JSON value.
pub type ChangeRow = serde_json::Map<String, JsonValue>;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CdcEvent {
    pub id: uuid::Uuid,
    pub lsn: u64,
    pub timestamp: DateTime<Utc>,
    pub transaction_id: Option<u32>,
    pub table: TableRef,
    pub operation: CdcOp,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TableRef {
    pub schema: String,
    pub name: String,
    pub relation_id: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum CdcOp {
    Insert { new: ChangeRow },
    Update { old_key: Option<ChangeRow>, new: ChangeRow },
    Delete { old_key: ChangeRow },
    Truncate { cascade: bool, restart_identity: bool },
}
