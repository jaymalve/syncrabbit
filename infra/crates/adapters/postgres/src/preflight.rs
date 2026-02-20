use syncrabbit_core::adapter::PreflightResult;
use syncrabbit_core::error::{SyncRabbitError, Result};
use tokio_postgres::{Client, NoTls};

/// Connect to Postgres (standard, non-replication) for diagnostic queries.
pub async fn connect_standard(connection_string: &str) -> Result<Client> {
    let (client, connection) = tokio_postgres::connect(connection_string, NoTls)
        .await
        .map_err(|e| SyncRabbitError::Connection(e.to_string()))?;

    tokio::spawn(async move {
        if let Err(e) = connection.await {
            tracing::error!("preflight connection error: {}", e);
        }
    });

    Ok(client)
}

/// Run all preflight checks and return results.
pub async fn run_preflight(connection_string: &str) -> Result<Vec<PreflightResult>> {
    let client = connect_standard(connection_string).await?;
    let mut results = Vec::new();

    // 1. Check wal_level = logical
    results.push(check_wal_level(&client).await);

    // 2. Check max_replication_slots > 0
    results.push(check_max_replication_slots(&client).await);

    // 3. Check user has REPLICATION privilege
    results.push(check_replication_permission(&client).await);

    Ok(results)
}

async fn check_wal_level(client: &Client) -> PreflightResult {
    match client.query_one("SHOW wal_level", &[]).await {
        Ok(row) => {
            let level: String = row.get(0);
            if level == "logical" {
                PreflightResult {
                    check_name: "wal_level".into(),
                    passed: true,
                    message: format!("wal_level = {}", level),
                }
            } else {
                PreflightResult {
                    check_name: "wal_level".into(),
                    passed: false,
                    message: format!(
                        "wal_level is '{}', must be 'logical'. \
                         Set wal_level = logical in postgresql.conf and restart.",
                        level
                    ),
                }
            }
        }
        Err(e) => PreflightResult {
            check_name: "wal_level".into(),
            passed: false,
            message: format!("failed to query wal_level: {}", e),
        },
    }
}

async fn check_max_replication_slots(client: &Client) -> PreflightResult {
    match client
        .query_one("SHOW max_replication_slots", &[])
        .await
    {
        Ok(row) => {
            let val: String = row.get(0);
            let slots: i32 = val.parse().unwrap_or(0);
            if slots > 0 {
                PreflightResult {
                    check_name: "max_replication_slots".into(),
                    passed: true,
                    message: format!("max_replication_slots = {}", slots),
                }
            } else {
                PreflightResult {
                    check_name: "max_replication_slots".into(),
                    passed: false,
                    message: "max_replication_slots is 0. Increase it and restart.".into(),
                }
            }
        }
        Err(e) => PreflightResult {
            check_name: "max_replication_slots".into(),
            passed: false,
            message: format!("failed to query max_replication_slots: {}", e),
        },
    }
}

async fn check_replication_permission(client: &Client) -> PreflightResult {
    match client
        .query_one(
            "SELECT rolreplication, rolsuper FROM pg_roles WHERE rolname = current_user",
            &[],
        )
        .await
    {
        Ok(row) => {
            let has_replication: bool = row.get(0);
            let is_super: bool = row.get(1);
            if has_replication || is_super {
                PreflightResult {
                    check_name: "replication_permission".into(),
                    passed: true,
                    message: "user has REPLICATION privilege".into(),
                }
            } else {
                PreflightResult {
                    check_name: "replication_permission".into(),
                    passed: false,
                    message: format!(
                        "user lacks REPLICATION privilege. Run as superuser:\n  \
                         ALTER USER <username> WITH REPLICATION;"
                    ),
                }
            }
        }
        Err(e) => PreflightResult {
            check_name: "replication_permission".into(),
            passed: false,
            message: format!("failed to check permissions: {}", e),
        },
    }
}
