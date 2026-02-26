import { spawn, type ChildProcess } from "child_process";
import http from "http";
import { getEnginePath } from "@syncrabbit/engine-core";
import { findFreePort } from "./port";
import type { EngineOptions, EngineInfo, EngineState } from "./types";

const DEFAULT_HOST = "127.0.0.1";
const DEFAULT_SLOT = "syncrabbit_slot";
const DEFAULT_PUBLICATION = "syncrabbit_pub";
const HEALTH_CHECK_TIMEOUT_MS = 15_000;
const HEALTH_CHECK_INTERVAL_MS = 200;
const STOP_TIMEOUT_MS = 5_000;

export class EngineManager {
  private child: ChildProcess | null = null;
  private _port: number | null = null;
  private _state: EngineState = "idle";
  private options: Required<
    Pick<EngineOptions, "host" | "slotName" | "publicationName" | "debug">
  > &
    EngineOptions;
  private cleanupRegistered = false;

  constructor(options?: EngineOptions) {
    this.options = {
      host: DEFAULT_HOST,
      slotName: DEFAULT_SLOT,
      publicationName: DEFAULT_PUBLICATION,
      debug: false,
      ...options,
    };
  }

  get state(): EngineState {
    return this._state;
  }

  isRunning(): boolean {
    return this._state === "running";
  }

  getPort(): number | null {
    return this._port;
  }

  getWsUrl(): string | null {
    if (!this._port) return null;
    return `ws://${this.options.host}:${this._port}/ws`;
  }

  async ensureRunning(): Promise<EngineInfo> {
    if (this._state === "running" && this._port) {
      return this.buildInfo();
    }
    return this.start();
  }

  async start(): Promise<EngineInfo> {
    if (this._state === "running" && this._port) {
      return this.buildInfo();
    }

    if (this._state === "starting") {
      throw new Error("Engine is already starting. Await the first start() call.");
    }

    this._state = "starting";

    const databaseUrl =
      this.options.databaseUrl || process.env.DATABASE_URL;
    if (!databaseUrl) {
      this._state = "idle";
      throw new Error(
        "DATABASE_URL is required. Set it via EngineOptions.databaseUrl or the DATABASE_URL environment variable."
      );
    }

    const port = this.options.port || (await findFreePort());
    const binaryPath = this.options.binaryPath || getEnginePath();
    const listenAddr = `${this.options.host}:${port}`;

    const args = [
      "serve",
      "--listen",
      listenAddr,
      "--database-url",
      databaseUrl,
      "--slot-name",
      this.options.slotName,
      "--publication-name",
      this.options.publicationName,
    ];

    this.child = spawn(binaryPath, args, {
      stdio: ["ignore", "pipe", "pipe"],
      env: process.env,
    });

    if (this.options.debug) {
      this.child.stdout?.on("data", (data: Buffer) => {
        process.stderr.write(`[syncrabbit-engine] ${data.toString()}`);
      });
    }

    this.child.stderr?.on("data", (data: Buffer) => {
      if (this.options.debug) {
        process.stderr.write(`[syncrabbit-engine] ${data.toString()}`);
      }
    });

    this.child.on("exit", (code, signal) => {
      if (this._state === "running") {
        // Unexpected exit
        if (this.options.debug) {
          console.error(
            `[syncrabbit-engine] Process exited unexpectedly (code=${code}, signal=${signal})`
          );
        }
      }
      this.child = null;
      this._state = "stopped";
    });

    this._port = port;
    this.registerCleanup();

    try {
      await this.waitForHealthy(port);
    } catch (err) {
      await this.stop();
      this._state = "idle";
      throw err;
    }

    this._state = "running";
    return this.buildInfo();
  }

  async stop(): Promise<void> {
    if (!this.child) {
      this._state = "stopped";
      return;
    }

    this._state = "stopping";
    const child = this.child;

    // Try graceful shutdown first
    child.kill("SIGTERM");

    await new Promise<void>((resolve) => {
      const timeout = setTimeout(() => {
        // Force kill after timeout
        if (child.exitCode === null) {
          child.kill("SIGKILL");
        }
        resolve();
      }, STOP_TIMEOUT_MS);

      child.once("exit", () => {
        clearTimeout(timeout);
        resolve();
      });
    });

    this.child = null;
    this._state = "stopped";
  }

  private buildInfo(): EngineInfo {
    const port = this._port!;
    const host = this.options.host;
    return {
      port,
      wsUrl: `ws://${host}:${port}/ws`,
      httpUrl: `http://${host}:${port}`,
    };
  }

  private async waitForHealthy(port: number): Promise<void> {
    const start = Date.now();
    const url = `http://${this.options.host}:${port}/health`;

    while (Date.now() - start < HEALTH_CHECK_TIMEOUT_MS) {
      try {
        const ok = await this.httpGet(url);
        if (ok) return;
      } catch {
        // Engine not ready yet, retry
      }
      await sleep(HEALTH_CHECK_INTERVAL_MS);
    }

    throw new Error(
      `SyncRabbit engine failed to start within ${HEALTH_CHECK_TIMEOUT_MS}ms. ` +
        `Check that DATABASE_URL is correct and PostgreSQL is reachable.`
    );
  }

  private httpGet(url: string): Promise<boolean> {
    return new Promise((resolve, reject) => {
      const req = http.get(url, { timeout: 2000 }, (res) => {
        res.resume(); // drain the response
        resolve(res.statusCode === 200);
      });
      req.on("error", reject);
      req.on("timeout", () => {
        req.destroy();
        reject(new Error("timeout"));
      });
    });
  }

  private registerCleanup(): void {
    if (this.cleanupRegistered) return;
    this.cleanupRegistered = true;

    const cleanup = () => {
      if (this.child && this.child.exitCode === null) {
        this.child.kill("SIGTERM");
        // Give a brief window for graceful shutdown
        setTimeout(() => {
          if (this.child && this.child.exitCode === null) {
            this.child.kill("SIGKILL");
          }
        }, 1000);
      }
    };

    process.on("exit", cleanup);
    process.on("SIGINT", () => {
      cleanup();
      process.exit(0);
    });
    process.on("SIGTERM", () => {
      cleanup();
      process.exit(0);
    });
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
