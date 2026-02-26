import chalk from "chalk";
import dotenv from "dotenv";
import { execFileSync } from "child_process";
import { getEnginePath } from "@syncrabbit/engine-core";

export async function generateCommand(output?: string): Promise<void> {
  dotenv.config();
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    console.error(
      chalk.red("DATABASE_URL not found. Set it in your .env file.")
    );
    process.exit(1);
  }

  const outputPath = output || "./generated/syncrabbit.d.ts";
  const enginePath = getEnginePath();

  try {
    console.log(chalk.blue("Generating TypeScript types..."));

    execFileSync(
      enginePath,
      ["generate", "--database-url", databaseUrl, "--output", outputPath],
      { stdio: "inherit" }
    );

    console.log(chalk.green(`\nTypes generated: ${outputPath}`));
  } catch (err) {
    console.error(chalk.red(`Failed: ${(err as Error).message}`));
    process.exit(1);
  }
}
