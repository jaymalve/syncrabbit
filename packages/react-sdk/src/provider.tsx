import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { SyncRabbitClient } from "./client";
import { TableInvalidator } from "./invalidator";

interface SyncRabbitContextValue {
  client: SyncRabbitClient;
  invalidator: TableInvalidator;
}

const SyncRabbitContext = createContext<SyncRabbitContextValue | null>(null);

export interface SyncRabbitProviderProps {
  /** WebSocket URL of the SyncRabbit engine. If omitted, defaults to ws://localhost:4500/ws */
  url?: string;
  children: ReactNode;
}

const DEFAULT_WS_URL = "ws://localhost:4500/ws";

export function SyncRabbitProvider({ url, children }: SyncRabbitProviderProps) {
  // useState lazy init — value persists across strict mode remounts
  const [value] = useState<SyncRabbitContextValue>(() => ({
    client: new SyncRabbitClient(url || DEFAULT_WS_URL),
    invalidator: new TableInvalidator(),
  }));

  useEffect(() => {
    value.client.connect();
    return () => {
      value.client.disconnect();
      value.invalidator.clear();
    };
  }, [value]);

  return (
    <SyncRabbitContext.Provider value={value}>
      {children}
    </SyncRabbitContext.Provider>
  );
}

export function useSyncRabbitClient(): SyncRabbitClient {
  const ctx = useContext(SyncRabbitContext);
  if (!ctx) {
    throw new Error("useSyncRabbitClient must be used within a <SyncRabbitProvider>");
  }
  return ctx.client;
}

export function useSyncRabbitInvalidator(): TableInvalidator {
  const ctx = useContext(SyncRabbitContext);
  if (!ctx) {
    throw new Error("useSyncRabbitInvalidator must be used within a <SyncRabbitProvider>");
  }
  return ctx.invalidator;
}
