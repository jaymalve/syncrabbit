use clap::Parser;

#[derive(Parser, Debug)]
#[command(name = "syncrabbit-orchestrator", about = "Multi-tenant CDC pipeline orchestrator")]
pub struct Config {
    /// Address for the WebSocket server (client-facing)
    #[arg(long, default_value = "0.0.0.0:3001", env = "WS_LISTEN")]
    pub ws_listen: String,

    /// Address for the admin HTTP API (called by dashboard/control-plane)
    #[arg(long, default_value = "127.0.0.1:3003", env = "ADMIN_LISTEN")]
    pub admin_listen: String,

    /// Base domain for extracting database IDs from Host header
    #[arg(long, default_value = "syncrabbit.live", env = "BASE_DOMAIN")]
    pub base_domain: String,

    /// Shared admin secret for authenticating dashboard -> orchestrator calls
    #[arg(long, env = "ADMIN_SECRET")]
    pub admin_secret: String,

    /// AES-256-GCM encryption key (base64-encoded, 32 bytes) for decrypting database URLs
    #[arg(long, env = "SYNCRABBIT_ENCRYPTION_KEY")]
    pub encryption_key: String,
}
