// test-app/instrumentation.ts
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { registerSyncRabbit } = await import("@syncrabbit/nextjs/server");
    await registerSyncRabbit();
  }
}
