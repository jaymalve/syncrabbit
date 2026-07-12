use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};

use async_trait::async_trait;
use tokio::sync::{mpsc, Notify};
use tokio::time::{self, Duration};
use tokio_postgres::NoTls;

use syncrabbit_core::adapter::{AdapterFactory, CdcAdapter, DatabaseConfig, PreflightResult};
use syncrabbit_core::error::{SyncRabbitError, Result};
use syncrabbit_core::event::{CdcEvent, CdcOp, TableRef};

use crate::schema_registry::SchemaRegistry;
use crate::wal_parser::{self, WalMessage};

#[derive(Debug, Clone)]
pub struct PostgresConfig {
    pub connection_string: String,
    pub slot_name: String,
    pub publication_name: String,
}

pub struct PostgresAdapter {
    config: PostgresConfig,
    schema_registry: Arc<SchemaRegistry>,
    stop_signal: Arc<Notify>,
    running: Arc<AtomicBool>,
}

impl PostgresAdapter {
    pub fn new(config: PostgresConfig) -> Self {
        Self {
            config,
            schema_registry: Arc::new(SchemaRegistry::new()),
            stop_signal: Arc::new(Notify::new()),
            running: Arc::new(AtomicBool::new(false)),
        }
    }

    pub fn config(&self) -> &PostgresConfig {
        &self.config
    }
}

#[async_trait]
impl CdcAdapter for PostgresAdapter {
    fn name(&self) -> &str {
        "postgres"
    }

    async fn preflight_check(&self) -> Result<Vec<PreflightResult>> {
        crate::preflight::run_preflight(&self.config.connection_string).await
    }

    async fn start_streaming(&self, tx: mpsc::Sender<CdcEvent>) -> Result<()> {
        self.running.store(true, Ordering::SeqCst);

        // Use a polling approach: periodically peek at the replication slot
        // for new changes using pg_logical_slot_peek_binary_changes / get_binary_changes.
        //
        // This avoids the complexity of the streaming replication protocol
        // (which requires CopyBoth mode not exposed in tokio-postgres Client API).
        //
        // For production, you'd use a raw TCP connection with the streaming
        // replication protocol, or a crate like `pgwire`.
        // This polling approach is correct and works with standard tokio-postgres.

        let (client, connection) = tokio_postgres::connect(
            &self.config.connection_string,
            NoTls,
        )
        .await
        .map_err(|e| SyncRabbitError::Connection(format!("connect failed: {}", e)))?;

        tokio::spawn(async move {
            if let Err(e) = connection.await {
                tracing::error!("connection error: {}", e);
            }
        });

        let registry = self.schema_registry.clone();
        let stop = self.stop_signal.clone();
        let running = self.running.clone();
        let slot_name = self.config.slot_name.clone();
        let publication_name = self.config.publication_name.clone();

        // Poll interval — tune based on latency requirements
        let poll_interval = Duration::from_millis(100);
        let mut current_xid: Option<u32> = None;

        tracing::info!("CDC polling started on slot '{}'", slot_name);

        loop {
            if !running.load(Ordering::SeqCst) {
                break;
            }

            tokio::select! {
                _ = stop.notified() => {
                    tracing::info!("stop signal received, ending CDC stream");
                    break;
                }
                _ = time::sleep(poll_interval) => {
                    // Consume changes from the replication slot.
                    // pg_logical_slot_get_binary_changes consumes and advances the slot.
                    // We use the text output plugin to get changes in a parseable format.
                    let query = format!(
                        "SELECT lsn::text, xid::text, data FROM pg_logical_slot_get_binary_changes('{}', NULL, NULL, 'proto_version', '1', 'publication_names', '{}')",
                        slot_name, publication_name
                    );

                    match client.query(&query, &[]).await {
                        Ok(rows) => {
                            for row in rows {
                                let lsn_str: String = row.get(0);
                                let xid_val: String = row.get(1);
                                let data: Vec<u8> = row.get(2);

                                let lsn = parse_lsn(lsn_str.as_str());
                                let xid: u32 = xid_val.parse().unwrap_or(0);
                                current_xid = Some(xid);

                                match wal_parser::parse_wal_message(data.as_slice()) {
                                    Ok(wal_msg) => {
                                        if let Some(event) = process_wal_message(
                                            wal_msg,
                                            &registry,
                                            &mut current_xid,
                                            lsn,
                                        ) {
                                            if tx.send(event).await.is_err() {
                                                tracing::warn!("CDC channel closed");
                                                running.store(false, Ordering::SeqCst);
                                                break;
                                            }
                                        }
                                    }
                                    Err(e) => {
                                        tracing::warn!("WAL parse error: {}", e);
                                    }
                                }
                            }
                        }
                        Err(e) => {
                            tracing::error!("failed to poll replication slot: {}", e);
                            // Back off on error
                            time::sleep(Duration::from_secs(1)).await;
                        }
                    }
                }
            }
        }

        self.running.store(false, Ordering::SeqCst);
        Ok(())
    }

    async fn acknowledge(&self, _lsn: u64) -> Result<()> {
        // With pg_logical_slot_get_binary_changes, consumption is automatic —
        // changes are acknowledged when consumed from the slot.
        Ok(())
    }

    async fn stop(&self) -> Result<()> {
        self.running.store(false, Ordering::SeqCst);
        self.stop_signal.notify_one();
        Ok(())
    }

    async fn teardown(&self) -> Result<()> {
        crate::replication::drop_replication_slot_by_url(
            &self.config.connection_string,
            &self.config.slot_name,
        )
        .await
    }
}

/// Builds `PostgresAdapter`s for the engine's pipeline manager.
pub struct PostgresAdapterFactory;

impl AdapterFactory for PostgresAdapterFactory {
    fn create(&self, config: &DatabaseConfig) -> Result<Arc<dyn CdcAdapter>> {
        Ok(Arc::new(PostgresAdapter::new(PostgresConfig {
            connection_string: config.database_url.clone(),
            slot_name: config.slot_name.clone(),
            publication_name: config.publication_name.clone(),
        })))
    }
}

/// Parse a PostgreSQL LSN string like "0/16B3748" into a u64.
fn parse_lsn(lsn_str: &str) -> u64 {
    let parts: Vec<&str> = lsn_str.split('/').collect();
    if parts.len() == 2 {
        let high = u64::from_str_radix(parts[0], 16).unwrap_or(0);
        let low = u64::from_str_radix(parts[1], 16).unwrap_or(0);
        (high << 32) | low
    } else {
        0
    }
}

/// Convert a parsed WAL message into a CdcEvent (if applicable).
fn process_wal_message(
    msg: WalMessage,
    registry: &SchemaRegistry,
    current_xid: &mut Option<u32>,
    lsn: u64,
) -> Option<CdcEvent> {
    match msg {
        WalMessage::Begin(b) => {
            *current_xid = Some(b.xid);
            None
        }
        WalMessage::Commit(_) => {
            *current_xid = None;
            None
        }
        WalMessage::Relation(rel) => {
            let schema = wal_parser::relation_to_schema(&rel);
            registry.upsert(rel.relation_id, schema);
            None
        }
        WalMessage::Insert(ins) => {
            let schema = registry.get(ins.relation_id)?;
            let new_row = wal_parser::tuple_to_change_row(&ins.tuple, &schema);
            Some(CdcEvent {
                id: uuid::Uuid::new_v4(),
                lsn,
                timestamp: chrono::Utc::now(),
                transaction_id: *current_xid,
                table: TableRef {
                    schema: schema.schema_name.clone(),
                    name: schema.table_name.clone(),
                    relation_id: ins.relation_id,
                },
                operation: CdcOp::Insert { new: new_row },
            })
        }
        WalMessage::Update(upd) => {
            let schema = registry.get(upd.relation_id)?;
            let old_key = upd
                .old_tuple
                .as_ref()
                .map(|t| wal_parser::tuple_to_change_row(t, &schema));
            let new_row = wal_parser::tuple_to_change_row(&upd.new_tuple, &schema);
            Some(CdcEvent {
                id: uuid::Uuid::new_v4(),
                lsn,
                timestamp: chrono::Utc::now(),
                transaction_id: *current_xid,
                table: TableRef {
                    schema: schema.schema_name.clone(),
                    name: schema.table_name.clone(),
                    relation_id: upd.relation_id,
                },
                operation: CdcOp::Update {
                    old_key,
                    new: new_row,
                },
            })
        }
        WalMessage::Delete(del) => {
            let schema = registry.get(del.relation_id)?;
            let old_row = wal_parser::tuple_to_change_row(&del.old_tuple, &schema);
            Some(CdcEvent {
                id: uuid::Uuid::new_v4(),
                lsn,
                timestamp: chrono::Utc::now(),
                transaction_id: *current_xid,
                table: TableRef {
                    schema: schema.schema_name.clone(),
                    name: schema.table_name.clone(),
                    relation_id: del.relation_id,
                },
                operation: CdcOp::Delete { old_key: old_row },
            })
        }
        WalMessage::Truncate(trunc) => {
            if let Some(&rel_id) = trunc.relation_ids.first() {
                let schema = registry.get(rel_id)?;
                Some(CdcEvent {
                    id: uuid::Uuid::new_v4(),
                    lsn,
                    timestamp: chrono::Utc::now(),
                    transaction_id: *current_xid,
                    table: TableRef {
                        schema: schema.schema_name.clone(),
                        name: schema.table_name.clone(),
                        relation_id: rel_id,
                    },
                    operation: CdcOp::Truncate {
                        cascade: trunc.flags & 1 != 0,
                        restart_identity: trunc.flags & 2 != 0,
                    },
                })
            } else {
                None
            }
        }
        WalMessage::Unknown(_) => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_lsn() {
        assert_eq!(parse_lsn("0/16B3748"), 0x16B3748);
        assert_eq!(parse_lsn("1/16B3748"), (1u64 << 32) | 0x16B3748);
        assert_eq!(parse_lsn("0/0"), 0);
    }
}
