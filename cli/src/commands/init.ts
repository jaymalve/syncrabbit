import path from "path";
import chalk from "chalk";
import dotenv from "dotenv";
import inquirer from "inquirer";
import { apiCall } from "../api.js";
import {
  loadCredentials,
  loadProjectConfig,
  saveProjectConfig,
} from "../config.js";

interface CreateProjectResponse {
  project_id: string;
  url: string;
}

interface InitProjectResponse {
  ok: boolean;
  checks: Array<{ check: string; passed: boolean; message: string }>;
}

export async function initCommand(): Promise<void> {
  // 1. Load credentials
  const creds = loadCredentials();
  if (!creds) {
    console.error(
      chalk.red("Not logged in. Run `syncrabbit login` or `syncrabbit register` first.")
    );
    process.exit(1);
  }

  // 2. Check for existing project
  const existing = loadProjectConfig();
  if (existing) {
    console.log(
      chalk.yellow(`Project already initialized: ${existing.projectId}`)
    );
    console.log(chalk.yellow(`URL: ${existing.url}`));

    const { overwrite } = await inquirer.prompt([
      {
        type: "confirm",
        name: "overwrite",
        message: "Re-initialize with a new project?",
        default: false,
      },
    ]);

    if (!overwrite) {
      return;
    }
  }

  // 3. Load DATABASE_URL from .env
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

  const projectName = path.basename(process.cwd());

  console.log(chalk.blue("\nCreating project..."));

  try {
    // 4. Create project
    const project = await apiCall<CreateProjectResponse>(
      creds.apiUrl,
      "/api/projects",
      {
        method: "POST",
        body: { name: projectName, database_url: databaseUrl },
        token: creds.token,
      }
    );

    console.log(chalk.green(`  Project created: ${project.project_id}`));

    // 5. Initialize (create replication slot + publication)
    console.log(chalk.blue("Initializing database..."));

    const initResult = await apiCall<InitProjectResponse>(
      creds.apiUrl,
      `/api/projects/${project.project_id}/init`,
      {
        method: "POST",
        token: creds.token,
      }
    );

    for (const check of initResult.checks) {
      const icon = check.passed ? chalk.green("PASS") : chalk.red("FAIL");
      console.log(`  [${icon}] ${check.check}: ${check.message}`);
    }

    if (!initResult.ok) {
      console.error(
        chalk.red("\nInitialization failed. Fix the issues above and re-run `syncrabbit init`.")
      );
      process.exit(1);
    }

    // 6. Save project config
    saveProjectConfig({
      projectId: project.project_id,
      url: project.url,
      apiUrl: creds.apiUrl,
    });

    // 7. Print success
    console.log(chalk.green("\nYour syncrabbit project is ready!\n"));
    console.log("Add to your React app:\n");
    console.log(
      chalk.cyan(`  <SyncRabbitProvider url="${project.url}">`)
    );
    console.log(chalk.cyan("    <App />"));
    console.log(chalk.cyan("  </SyncRabbitProvider>\n"));
  } catch (err) {
    console.error(chalk.red(`\nFailed: ${(err as Error).message}`));
    process.exit(1);
  }
}
