import chalk from "chalk";
import dotenv from "dotenv";
import { execFileSync } from "child_process";
import { getEnginePath } from "@syncrabbit/engine-core";

export async function checkCommand(): Promise<void> {
  dotenv.config();
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    console.error(
      chalk.red("DATABASE_URL not found. Set it in your .env file.")
    );
    process.exit(1);
  }

  const enginePath = getEnginePath();

  try {
    console.log(chalk.blue("Running preflight checks...\n"));
    execFileSync(enginePath, ["check", "--database-url", databaseUrl], {
      stdio: "inherit",
    });
    console.log(chalk.green("\nAll checks passed!"));
  } catch (err) {
    console.error(chalk.red(`\nChecks failed: ${(err as Error).message}`));
    process.exit(1);
  }
}
