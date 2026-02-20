use clap::{Parser, Subcommand};

#[derive(Parser, Debug)]
#[command(name = "syncrabbit", about = "Reactive database layer")]
pub struct Cli {
    #[command(subcommand)]
    pub command: Command,
}

#[derive(Subcommand, Debug)]
pub enum Command {
    /// Start the syncrabbit server
    Serve {
        #[arg(long, default_value = "0.0.0.0:3001")]
        listen: String,

        #[arg(long, env = "DATABASE_URL")]
        database_url: String,

        #[arg(long, default_value = "syncrabbit_slot")]
        slot_name: String,

        #[arg(long, default_value = "syncrabbit_pub")]
        publication_name: String,
    },
    /// Run pre-flight checks without starting the server
    Check {
        #[arg(long, env = "DATABASE_URL")]
        database_url: String,
    },
    /// Set up replication slot and publication
    Init {
        #[arg(long, env = "DATABASE_URL")]
        database_url: String,

        #[arg(long, default_value = "syncrabbit_slot")]
        slot_name: String,

        #[arg(long, default_value = "syncrabbit_pub")]
        publication_name: String,
    },
    /// Generate TypeScript types from database schema
    Generate {
        #[arg(long, env = "DATABASE_URL")]
        database_url: String,

        #[arg(long, default_value = "./generated/syncrabbit.d.ts")]
        output: String,
    },
}

#[derive(Debug, Clone)]
pub struct ServerConfig {
    pub listen_addr: String,
    pub slot_name: String,
    pub publication_name: String,
}
