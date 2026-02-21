use syncrabbit_core::error::{SyncRabbitError, Result};
use tokio_postgres::Client;

/// Ensure the publication exists; create it if not.
pub async fn ensure_publication(client: &Client, publication_name: &str) -> Result<()> {
    let exists = client
        .query_opt(
            "SELECT 1 FROM pg_publication WHERE pubname = $1",
            &[&publication_name],
        )
        .await
        .map_err(|e| SyncRabbitError::Adapter(format!("failed to check publication: {}", e)))?;

    if exists.is_none() {
        let sql = format!(
            "CREATE PUBLICATION {} FOR ALL TABLES",
            quote_ident(publication_name)
        );
        client
            .simple_query(&sql)
            .await
            .map_err(|e| SyncRabbitError::Adapter(format!("failed to create publication: {}", e)))?;
        tracing::info!("created publication '{}'", publication_name);
    } else {
        tracing::info!("publication '{}' already exists", publication_name);
    }

    Ok(())
}

/// Ensure the replication slot exists; create it if not.
pub async fn ensure_replication_slot(client: &Client, slot_name: &str) -> Result<()> {
    let exists = client
        .query_opt(
            "SELECT 1 FROM pg_replication_slots WHERE slot_name = $1",
            &[&slot_name],
        )
        .await
        .map_err(|e| SyncRabbitError::Adapter(format!("failed to check replication slot: {}", e)))?;

    if exists.is_none() {
        let sql = format!(
            "SELECT pg_create_logical_replication_slot('{}', 'pgoutput')",
            slot_name
        );
        client
            .simple_query(&sql)
            .await
            .map_err(|e| {
                SyncRabbitError::Adapter(format!("failed to create replication slot: {}", e))
            })?;
        tracing::info!("created replication slot '{}'", slot_name);
    } else {
        tracing::info!("replication slot '{}' already exists", slot_name);
    }

    Ok(())
}

/// Drop a replication slot (useful for cleanup).
pub async fn drop_replication_slot(client: &Client, slot_name: &str) -> Result<()> {
    let sql = format!(
        "SELECT pg_drop_replication_slot('{}')",
        slot_name
    );
    client
        .simple_query(&sql)
        .await
        .map_err(|e| SyncRabbitError::Adapter(format!("failed to drop replication slot: {}", e)))?;
    tracing::info!("dropped replication slot '{}'", slot_name);
    Ok(())
}

/// Convenience wrapper: opens a short-lived connection, drops the slot, and disconnects.
pub async fn drop_replication_slot_by_url(connection_string: &str, slot_name: &str) -> Result<()> {
    let (client, connection) =
        tokio_postgres::connect(connection_string, tokio_postgres::NoTls)
            .await
            .map_err(|e| {
                SyncRabbitError::Adapter(format!("connect for slot drop: {}", e))
            })?;
    tokio::spawn(async move {
        let _ = connection.await;
    });
    drop_replication_slot(&client, slot_name).await
}

/// Simple identifier quoting (prevents SQL injection in DDL).
fn quote_ident(name: &str) -> String {
    format!("\"{}\"", name.replace('"', "\"\""))
}
