/**
 * func platforms command - Search for available platforms
 */

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { getAuthenticatedAgent } from '../util/atproto.js';
import { searchPlatforms, getPlatformInfo } from '../util/platform.js';

export const platformsCommand = new Command('platforms')
  .description('Search for available platforms');

platformsCommand
  .command('search')
  .description('Search for platforms')
  .argument('[query]', 'Search query')
  .action(async (query?: string) => {
    const spinner = ora('Searching for platforms...').start();

    try {
      const agent = await getAuthenticatedAgent();
      const platforms = await searchPlatforms(agent, query);

      spinner.stop();

      if (platforms.length === 0) {
        console.log(chalk.yellow('No platforms found'));
        console.log();
        console.log(chalk.gray('Platform discovery is not yet fully implemented.'));
        console.log(chalk.gray('You can specify a platform DID directly with --platform.'));
        return;
      }

      console.log();
      console.log(chalk.bold(`Found ${platforms.length} platforms:`));
      console.log();

      for (const platform of platforms) {
        console.log(`  ${chalk.bold(platform.name ?? platform.did)}`);
        console.log(`    DID: ${platform.did}`);
        console.log(`    Endpoint: ${platform.endpoint}`);
        if (platform.description) {
          console.log(`    ${chalk.gray(platform.description)}`);
        }
        console.log();
      }
    } catch (err) {
      spinner.fail(chalk.red('Search failed'));
      console.error(err);
      process.exit(1);
    }
  });

platformsCommand
  .command('info <did>')
  .description('Get information about a specific platform')
  .action(async (did: string) => {
    const spinner = ora('Fetching platform info...').start();

    try {
      const agent = await getAuthenticatedAgent();
      const platform = await getPlatformInfo(agent, did);

      spinner.stop();

      if (!platform) {
        console.log(chalk.red('Platform not found'));
        process.exit(1);
      }

      console.log();
      console.log(chalk.bold(platform.name ?? 'Unnamed Platform'));
      console.log();
      console.log(`  DID: ${platform.did}`);
      console.log(`  Endpoint: ${platform.endpoint}`);

      if (platform.description) {
        console.log();
        console.log(`  ${platform.description}`);
      }

      console.log();
      console.log(chalk.bold('Capabilities'));
      console.log(`  HTTP: ${platform.capabilities.http ? chalk.green('Yes') : chalk.gray('No')}`);
      console.log(`  KV: ${platform.capabilities.kv ? chalk.green('Yes') : chalk.gray('No')}`);
      console.log(
        `  Nondeterministic: ${platform.capabilities.nondeterministic ? chalk.green('Yes') : chalk.gray('No')}`,
      );
      console.log(
        `  Subscriptions: ${platform.capabilities.subscriptions ? chalk.green('Yes') : chalk.gray('No')}`,
      );
      console.log(
        `  Schedules: ${platform.capabilities.schedules ? chalk.green('Yes') : chalk.gray('No')}`,
      );

      if (platform.capabilities.atproto?.length) {
        console.log(`  ATProto: ${platform.capabilities.atproto.join(', ')}`);
      }

      console.log();
      console.log(chalk.bold('Limits'));
      if (platform.limits.maxMemoryBytes) {
        console.log(`  Max memory: ${(platform.limits.maxMemoryBytes / 1024 / 1024).toFixed(0)} MB`);
      }
      if (platform.limits.maxTimeoutMs) {
        console.log(`  Max timeout: ${platform.limits.maxTimeoutMs}ms`);
      }
      if (platform.limits.maxWasmBytes) {
        console.log(`  Max WASM size: ${(platform.limits.maxWasmBytes / 1024 / 1024).toFixed(0)} MB`);
      }
      if (platform.limits.maxKvBytes) {
        console.log(`  Max KV storage: ${(platform.limits.maxKvBytes / 1024 / 1024).toFixed(0)} MB`);
      }
      if (platform.limits.maxConcurrency) {
        console.log(`  Max concurrency: ${platform.limits.maxConcurrency}`);
      }

      if (platform.pricing) {
        console.log();
        console.log(chalk.bold('Pricing'));
        console.log(`  Model: ${platform.pricing.model ?? 'unknown'}`);
        if (platform.pricing.details) {
          console.log(`  ${platform.pricing.details}`);
        }
      }

      console.log();
    } catch (err) {
      spinner.fail(chalk.red('Failed to fetch platform info'));
      console.error(err);
      process.exit(1);
    }
  });
