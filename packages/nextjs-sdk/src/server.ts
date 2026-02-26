import { ensureEngine, type EngineOptions } from "@syncrabbit/node";

const DEFAULT_PORT = 4500;

/**
 * Start the SyncRabbit engine when your Next.js server boots.
 * Call this from `instrumentation.ts` in your project root.
 *
 * The engine runs on a fixed port (4500) so `<SyncRabbitProvider>` connects
 * automatically — no URL passing needed, works with both server and client components.
 *
 * @example
 * ```ts
 * // instrumentation.ts
 * export async function register() {
 *   if (process.env.NEXT_RUNTIME === 'nodejs') {
 *     const { registerSyncRabbit } = await import('@syncrabbit/nextjs/server');
 *     await registerSyncRabbit();
 *   }
 * }
 * ```
 *
 * ```tsx
 * // app/layout.tsx (works as server OR client component)
 * import { SyncRabbitProvider } from '@syncrabbit/nextjs';
 *
 * export default function Layout({ children }) {
 *   return <SyncRabbitProvider>{children}</SyncRabbitProvider>;
 * }
 * ```
 */
export async function registerSyncRabbit(
  options?: EngineOptions
): Promise<void> {
  await ensureEngine({ port: DEFAULT_PORT, ...options });
}

// Re-export for advanced use cases
export { EngineManager, getOrCreateEngine, ensureEngine } from "@syncrabbit/node";
export type { EngineOptions, EngineInfo, EngineState } from "@syncrabbit/node";
