import chalk from "chalk";
import dotenv from "dotenv";
import inquirer from "inquirer";
import { execFileSync } from "child_process";
import { getEnginePath } from "@syncrabbit/engine-core";
import { saveLocalConfig, loadLocalConfig } from "../config.js";

export async function initCommand(): Promise<void> {
  // 1. Check for existing config
  const existing = loadLocalConfig();
  if (existing) {
    console.log(chalk.yellow("SyncRabbit is already initialized for this project."));

    const { overwrite } = await inquirer.prompt([
      {
        type: "confirm",
        name: "overwrite",
        message: "Re-initialize?",
        default: false,
      },
    ]);

    if (!overwrite) return;
  }

  // 2. Load DATABASE_URL from .env
  dotenv.config();
  let databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    const answer = await inquirer.prompt([
      {
        type: "input",
        name: "databaseUrl",
        message: "DATABASE_URL not found in .env. Enter your database URL:",
        validate: (v: string) =>
          v.startsWith("postgres") ? true : "Must be a PostgreSQL connection string",
      },
    ]);
    databaseUrl = answer.databaseUrl;
  }

  const slotName = "syncrabbit_slot";
  const publicationName = "syncrabbit_pub";
  const enginePath = getEnginePath();

  try {
    // 3. Run preflight checks
    console.log(chalk.blue("\nRunning preflight checks..."));
    execFileSync(enginePath, ["check", "--database-url", databaseUrl!], {
      stdio: "inherit",
    });

    // 4. Create replication slot + publication
    console.log(chalk.blue("\nInitializing database..."));
    execFileSync(
      enginePath,
      [
        "init",
        "--database-url",
        databaseUrl!,
        "--slot-name",
        slotName,
        "--publication-name",
        publicationName,
      ],
      { stdio: "inherit" }
    );

    // 5. Save local config
    saveLocalConfig({
      databaseUrl: databaseUrl!,
      slotName,
      publicationName,
    });

    // 6. Print success
    console.log(chalk.green("\nSyncRabbit initialized!\n"));
    console.log("Add to your app:\n");
    console.log(chalk.cyan("  npm install @syncrabbit/react @syncrabbit/node\n"));
    console.log(chalk.cyan("  // Next.js — app/layout.tsx"));
    console.log(chalk.cyan("  import { getSyncRabbitUrl } from '@syncrabbit/react/server';"));
    console.log(chalk.cyan("  const wsUrl = await getSyncRabbitUrl();"));
    console.log(chalk.cyan("  <SyncRabbitProvider url={wsUrl}>"));
    console.log(chalk.cyan("    <App />"));
    console.log(chalk.cyan("  </SyncRabbitProvider>\n"));
    console.log("Or start the engine manually for development:\n");
    console.log(chalk.cyan("  npx syncrabbit dev\n"));
  } catch (err) {
    console.error(chalk.red(`\nFailed: ${(err as Error).message}`));
    process.exit(1);
  }
}
