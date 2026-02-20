import chalk from "chalk";
import { apiCall } from "../api.js";
import { loadCredentials, loadProjectConfig } from "../config.js";

interface StatusResponse {
  status: string;
  pipeline_active: boolean;
  url: string;
}

export async function statusCommand(): Promise<void> {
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

  try {
    const status = await apiCall<StatusResponse>(
      creds.apiUrl,
      `/api/projects/${config.projectId}/status`,
      { token: creds.token }
    );

    console.log(chalk.bold("Project Status\n"));
    console.log(`  Project ID:      ${config.projectId}`);
    console.log(`  URL:             ${status.url}`);
    console.log(`  Status:          ${colorStatus(status.status)}`);
    console.log(`  Pipeline Active: ${status.pipeline_active ? chalk.green("yes") : chalk.gray("no")}`);
  } catch (err) {
    console.error(chalk.red(`Failed: ${(err as Error).message}`));
    process.exit(1);
  }
}

function colorStatus(status: string): string {
  switch (status) {
    case "active":
      return chalk.green(status);
    case "error":
      return chalk.red(status);
    case "pending":
      return chalk.yellow(status);
    case "paused":
      return chalk.gray(status);
    default:
      return status;
  }
}
