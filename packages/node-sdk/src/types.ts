export interface EngineOptions {
  /** PostgreSQL connection string. Defaults to process.env.DATABASE_URL */
  databaseUrl?: string;
  /** Port to listen on. Defaults to auto-find a free port */
  port?: number;
  /** Host to bind to. Defaults to "127.0.0.1" (localhost only) */
  host?: string;
  /** Replication slot name. Defaults to "syncrabbit_slot" */
  slotName?: string;
  /** Publication name. Defaults to "syncrabbit_pub" */
  publicationName?: string;
  /** Override path to the engine binary */
  binaryPath?: string;
  /** Enable debug logging from the engine */
  debug?: boolean;
}

export interface EngineInfo {
  port: number;
  wsUrl: string;
  httpUrl: string;
}

export type EngineState =
  | "idle"
  | "starting"
  | "running"
  | "stopping"
  | "stopped";
