import chalk from "chalk";
import dotenv from "dotenv";
import { spawn } from "child_process";
import { getEnginePath } from "@syncrabbit/engine-core";

export async function devCommand(port: string): Promise<void> {
  dotenv.config();
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    console.error(
      chalk.red("DATABASE_URL not found. Set it in your .env file.")
    );
    process.exit(1);
  }

  const enginePath = getEnginePath();
  const listenAddr = `127.0.0.1:${port}`;

  console.log(chalk.blue(`Starting SyncRabbit engine on ${listenAddr}...\n`));
  console.log(chalk.cyan(`  WebSocket URL: ws://${listenAddr}/ws`));
  console.log(chalk.cyan(`  Health check:  http://${listenAddr}/health\n`));
  console.log(chalk.gray("Press Ctrl+C to stop.\n"));

  const child = spawn(
    enginePath,
    [
      "serve",
      "--listen",
      listenAddr,
      "--database-url",
      databaseUrl,
      "--slot-name",
      "syncrabbit_slot",
      "--publication-name",
      "syncrabbit_pub",
    ],
    { stdio: "inherit" }
  );

  child.on("exit", (code) => {
    if (code !== 0 && code !== null) {
      console.error(chalk.red(`\nEngine exited with code ${code}`));
      process.exit(code);
    }
  });

  // Forward signals to child
  process.on("SIGINT", () => child.kill("SIGINT"));
  process.on("SIGTERM", () => child.kill("SIGTERM"));
}
