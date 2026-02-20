#!/usr/bin/env node

import { Command } from "commander";
import { loginCommand } from "./commands/login.js";
import { registerCommand } from "./commands/register.js";
import { initCommand } from "./commands/init.js";
import { statusCommand } from "./commands/status.js";
import { generateCommand } from "./commands/generate.js";

const program = new Command();

program
  .name("syncrabbit")
  .description("CLI for syncrabbit — zero-config real-time database sync")
  .version("0.1.0");

program
  .command("login")
  .description("Log in to your syncrabbit account")
  .action(loginCommand);

program
  .command("register")
  .description("Create a new syncrabbit account")
  .action(registerCommand);

program
  .command("init")
  .description("Initialize syncrabbit for this project")
  .action(initCommand);

program
  .command("status")
  .description("Check project status")
  .action(statusCommand);

program
  .command("generate")
  .description("Generate TypeScript types from your database schema")
  .option("-o, --output <path>", "Output file path", "./generated/syncrabbit.d.ts")
  .action((opts) => generateCommand(opts.output));

program.parse();
