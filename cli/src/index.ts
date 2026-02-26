#!/usr/bin/env node

import { Command } from "commander";
import { initCommand } from "./commands/init.js";
import { generateCommand } from "./commands/generate.js";
import { devCommand } from "./commands/dev.js";
import { checkCommand } from "./commands/check.js";

const program = new Command();

program
  .name("syncrabbit")
  .description("CLI for syncrabbit — zero-config real-time database sync")
  .version("0.1.0");

program
  .command("init")
  .description("Set up replication slot and publication for your database")
  .action(initCommand);

program
  .command("generate")
  .description("Generate TypeScript types from your database schema")
  .option("-o, --output <path>", "Output file path", "./generated/syncrabbit.d.ts")
  .action((opts) => generateCommand(opts.output));

program
  .command("dev")
  .description("Start the SyncRabbit engine in development mode")
  .option("-p, --port <port>", "Port to listen on", "3001")
  .action((opts) => devCommand(opts.port));

program
  .command("check")
  .description("Run preflight checks on your database")
  .action(checkCommand);

program.parse();
