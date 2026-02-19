#!/usr/bin/env node
/**
 * func.blue CLI
 *
 * Deploy and manage WASM functions on the AT Protocol.
 */

import { Command } from 'commander';
import { initCommand } from './commands/init.js';
import { buildCommand } from './commands/build.js';
import { deployCommand } from './commands/deploy.js';
import { envCommand } from './commands/env.js';
import { invokeCommand } from './commands/invoke.js';
import { logsCommand } from './commands/logs.js';
import { statusCommand } from './commands/status.js';
import { platformsCommand } from './commands/platforms.js';

const program = new Command();

program
  .name('func')
  .description('CLI for func.blue - deploy and manage WASM functions')
  .version('0.1.0');

// Add commands
program.addCommand(initCommand);
program.addCommand(buildCommand);
program.addCommand(deployCommand);
program.addCommand(envCommand);
program.addCommand(invokeCommand);
program.addCommand(logsCommand);
program.addCommand(statusCommand);
program.addCommand(platformsCommand);

// Parse arguments
program.parse();
