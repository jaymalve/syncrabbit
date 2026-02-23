import { EngineManager } from "./engine-manager";
import type { EngineOptions, EngineInfo } from "./types";

// Use globalThis to survive Next.js hot reloads in development.
// Without this, each HMR cycle would spawn a new engine process.
const GLOBAL_KEY = "__syncrabbit_engine__" as const;

declare global {
  // eslint-disable-next-line no-var
  var __syncrabbit_engine__: EngineManager | undefined;
}

export function getOrCreateEngine(options?: EngineOptions): EngineManager {
  if (!globalThis[GLOBAL_KEY]) {
    globalThis[GLOBAL_KEY] = new EngineManager(options);
  }
  return globalThis[GLOBAL_KEY];
}

/**
 * Ensure the SyncRabbit engine is running and return the WebSocket URL.
 * Safe to call multiple times — only one engine process will exist.
 */
export async function ensureEngine(
  options?: EngineOptions
): Promise<string> {
  const engine = getOrCreateEngine(options);
  const info: EngineInfo = await engine.ensureRunning();
  return info.wsUrl;
}
