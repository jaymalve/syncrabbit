import fs from "fs";
import path from "path";
import chalk from "chalk";
import { apiCall } from "../api.js";
import { loadCredentials, loadProjectConfig } from "../config.js";

interface GenerateResponse {
  typescript: string;
}

export async function generateCommand(output?: string): Promise<void> {
  const creds = loadCredentials();
  if (!creds) {
    console.error(chalk.red("Not logged in. Run `syncrabbit login` first."));
    process.exit(1);
  }

  const config = loadProjectConfig();
  if (!config) {
    console.error(
      chalk.red("No project found. Run `syncrabbit init` first.")
    );
    process.exit(1);
  }

  const outputPath = output || "./generated/syncrabbit.d.ts";

  try {
    console.log(chalk.blue("Generating TypeScript types..."));

    const result = await apiCall<GenerateResponse>(
      creds.apiUrl,
      `/api/projects/${config.projectId}/generate`,
      {
        method: "POST",
        token: creds.token,
      }
    );

    // Write the output file
    const dir = path.dirname(outputPath);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(outputPath, result.typescript);

    console.log(chalk.green(`\nTypes generated: ${outputPath}`));
  } catch (err) {
    console.error(chalk.red(`Failed: ${(err as Error).message}`));
    process.exit(1);
  }
}
