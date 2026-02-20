mod codegen;
mod config;
mod routes;
mod state;
mod ws;

use std::sync::Arc;

use clap::Parser;
use tokio::sync::mpsc;

use syncrabbit_core::adapter::CdcAdapter;
use syncrabbit_engine::manager::SubscriptionManager;
use syncrabbit_postgres::adapter::{PostgresAdapter, PostgresConfig};
use syncrabbit_postgres::preflight;
use syncrabbit_postgres::replication;

use crate::config::{Cli, Command, ServerConfig};
use crate::state::AppState;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "syncrabbit_server=info,syncrabbit_postgres=info,syncrabbit_engine=info".into()),
        )
        .init();

    let cli = Cli::parse();

    match cli.command {
        Command::Serve {
            listen,
            database_url,
            slot_name,
            publication_name,
        } => {
            run_server(listen, database_url, slot_name, publication_name).await?;
        }
        Command::Check { database_url } => {
            run_check(&database_url).await?;
        }
        Command::Init {
            database_url,
            slot_name,
            publication_name,
        } => {
            run_init(&database_url, &slot_name, &publication_name).await?;
        }
        Command::Generate {
            database_url,
            output,
        } => {
            codegen::run_generate(&database_url, &output).await?;
        }
    }

    Ok(())
}

async fn run_server(
    listen: String,
    database_url: String,
    slot_name: String,
    publication_name: String,
) -> anyhow::Result<()> {
    // 1. Run preflight checks
    tracing::info!("running preflight checks...");
    let results = preflight::run_preflight(&database_url).await?;
    let mut all_passed = true;
    for r in &results {
        if r.passed {
            tracing::info!("  [PASS] {}: {}", r.check_name, r.message);
        } else {
            tracing::error!("  [FAIL] {}: {}", r.check_name, r.message);
            all_passed = false;
        }
    }
    if !all_passed {
        anyhow::bail!("preflight checks failed — fix the issues above and retry");
    }

    // 2. Ensure replication infrastructure exists
    let standard_client = preflight::connect_standard(&database_url).await?;
    replication::ensure_publication(&standard_client, &publication_name).await?;
    replication::ensure_replication_slot(&standard_client, &slot_name).await?;
    drop(standard_client);

    // 3. Create shared state
    let manager = Arc::new(SubscriptionManager::new());
    let pg_config = PostgresConfig {
        connection_string: database_url.clone(),
        slot_name: slot_name.clone(),
        publication_name: publication_name.clone(),
    };
    let adapter = PostgresAdapter::new(pg_config);

    // 4. Start CDC event loop in background
    let (cdc_tx, mut cdc_rx) = mpsc::channel(8192);
    let adapter_handle = tokio::spawn(async move {
        if let Err(e) = adapter.start_streaming(cdc_tx).await {
            tracing::error!("CDC adapter error: {}", e);
        }
    });

    // 5. Dispatch loop: bridge adapter events -> subscription manager
    let mgr = manager.clone();
    let dispatch_handle = tokio::spawn(async move {
        while let Some(event) = cdc_rx.recv().await {
            tracing::debug!(
                table = %event.table.name,
                op = ?event.operation,
                "dispatching CDC event"
            );
            mgr.dispatch(&event);
        }
        tracing::info!("dispatch loop ended");
    });

    // 6. Start HTTP/WS server
    let server_config = ServerConfig {
        listen_addr: listen.clone(),
        slot_name,
        publication_name,
    };
    let app_state = Arc::new(AppState {
        subscription_manager: manager,
        config: server_config,
    });

    let app = routes::build_router(app_state);
    let listener = tokio::net::TcpListener::bind(&listen).await?;
    tracing::info!("syncrabbit server listening on {}", listen);

    axum::serve(listener, app).await?;

    // Cleanup
    adapter_handle.abort();
    dispatch_handle.abort();

    Ok(())
}

async fn run_check(database_url: &str) -> anyhow::Result<()> {
    println!("Running preflight checks...\n");
    let results = preflight::run_preflight(database_url).await?;

    println!("  {:<30} {:<8} {}", "Check", "Status", "Detail");
    println!("  {}", "-".repeat(70));

    let mut all_passed = true;
    for r in &results {
        let status = if r.passed { "PASS" } else { "FAIL" };
        println!("  {:<30} {:<8} {}", r.check_name, status, r.message);
        if !r.passed {
            all_passed = false;
        }
    }

    println!();
    if all_passed {
        println!("All checks passed!");
    } else {
        println!("Some checks failed. Fix the issues and re-run.");
        println!("Run `syncrabbit init` to create missing resources.");
        std::process::exit(1);
    }

    Ok(())
}

async fn run_init(
    database_url: &str,
    slot_name: &str,
    publication_name: &str,
) -> anyhow::Result<()> {
    println!("Initializing syncrabbit...\n");

    let client = preflight::connect_standard(database_url).await?;

    print!("  Creating publication '{}'... ", publication_name);
    match replication::ensure_publication(&client, publication_name).await {
        Ok(()) => println!("done"),
        Err(e) => println!("error: {}", e),
    }

    print!("  Creating replication slot '{}'... ", slot_name);
    match replication::ensure_replication_slot(&client, slot_name).await {
        Ok(()) => println!("done"),
        Err(e) => println!("error: {}", e),
    }

    println!("\nInitialization complete!");
    println!("Start the server with: syncrabbit serve --database-url <url>");

    Ok(())
}
