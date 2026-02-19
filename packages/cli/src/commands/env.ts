/**
 * func env command - Manage environment variables/secrets
 */

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { loadProjectConfig } from '../config/project.js';
import { loadEnvFile, filterEnvForCapabilities } from '../config/env.js';
import { getAuthenticatedAgent, getCurrentDid } from '../util/atproto.js';
import { getPlatformInfo, setSecret, deleteSecret } from '../util/platform.js';

export const envCommand = new Command('env')
  .description('Manage environment variables and secrets');

envCommand
  .command('push')
  .description('Push secrets from .env to the platform')
  .option('-c, --config <path>', 'Path to func.toml')
  .option('-e, --env-file <path>', 'Path to .env file')
  .option('-p, --platform <did>', 'Platform DID')
  .option('-d, --deploy <uri>', 'Deploy URI')
  .action(async (options: { config?: string; envFile?: string; platform?: string; deploy?: string }) => {
    const spinner = ora('Pushing secrets...').start();

    try {
      const config = loadProjectConfig(options.config);
      const envVars = loadEnvFile(options.envFile);

      // Filter to only allowed keys
      const allowedKeys = config.capabilities?.env ?? [];
      const secrets = filterEnvForCapabilities(envVars, allowedKeys);

      if (Object.keys(secrets).length === 0) {
        spinner.warn(chalk.yellow('No secrets to push'));
        console.log(chalk.gray('Add environment variable names to capabilities.env in func.toml'));
        return;
      }

      // Get platform info
      const platformDid = options.platform ?? config.deploy?.platform;
      if (!platformDid) {
        spinner.fail(chalk.red('No platform specified'));
        process.exit(1);
      }

      const agent = await getAuthenticatedAgent();
      const userDid = getCurrentDid();
      if (!userDid) {
        throw new Error('Not authenticated');
      }

      const platform = await getPlatformInfo(agent, platformDid);
      if (!platform) {
        spinner.fail(chalk.red(`Platform not found: ${platformDid}`));
        process.exit(1);
      }

      // Find deploy URI if not provided
      let deployUri = options.deploy;
      if (!deployUri) {
        const deploys = await agent.api.com.atproto.repo.listRecords({
          repo: userDid,
          collection: 'blue.func.deploy',
          limit: 100,
        });

        const deploy = deploys.data.records.find(
          (r) => (r.value as { platform: string }).platform === platformDid,
        );

        if (!deploy) {
          spinner.fail(chalk.red('No deployment found for this platform'));
          console.log(chalk.gray('Run "func deploy" first'));
          process.exit(1);
        }

        deployUri = deploy.uri;
      }

      // Push each secret
      for (const [key, value] of Object.entries(secrets)) {
        spinner.text = `Pushing ${key}...`;
        await setSecret(platform.endpoint, deployUri, key, value);
      }

      spinner.succeed(chalk.green(`Pushed ${Object.keys(secrets).length} secrets`));
    } catch (err) {
      spinner.fail(chalk.red('Failed to push secrets'));
      console.error(err);
      process.exit(1);
    }
  });

envCommand
  .command('list')
  .description('List configured secrets')
  .option('-c, --config <path>', 'Path to func.toml')
  .action(async (options: { config?: string }) => {
    try {
      const config = loadProjectConfig(options.config);
      const allowedKeys = config.capabilities?.env ?? [];

      if (allowedKeys.length === 0) {
        console.log(chalk.gray('No environment variables declared in capabilities'));
        return;
      }

      console.log(chalk.bold('Declared environment variables:'));
      for (const key of allowedKeys) {
        console.log(`  ${key}`);
      }
    } catch (err) {
      console.error(chalk.red('Failed to list secrets'));
      console.error(err);
      process.exit(1);
    }
  });

envCommand
  .command('delete <key>')
  .description('Delete a secret from the platform')
  .option('-c, --config <path>', 'Path to func.toml')
  .option('-p, --platform <did>', 'Platform DID')
  .option('-d, --deploy <uri>', 'Deploy URI')
  .action(async (key: string, options: { config?: string; platform?: string; deploy?: string }) => {
    const spinner = ora(`Deleting secret ${key}...`).start();

    try {
      const config = loadProjectConfig(options.config);

      const platformDid = options.platform ?? config.deploy?.platform;
      if (!platformDid) {
        spinner.fail(chalk.red('No platform specified'));
        process.exit(1);
      }

      const agent = await getAuthenticatedAgent();
      const userDid = getCurrentDid();
      if (!userDid) {
        throw new Error('Not authenticated');
      }

      const platform = await getPlatformInfo(agent, platformDid);
      if (!platform) {
        spinner.fail(chalk.red(`Platform not found: ${platformDid}`));
        process.exit(1);
      }

      // Find deploy URI if not provided
      let deployUri = options.deploy;
      if (!deployUri) {
        const deploys = await agent.api.com.atproto.repo.listRecords({
          repo: userDid,
          collection: 'blue.func.deploy',
          limit: 100,
        });

        const deploy = deploys.data.records.find(
          (r) => (r.value as { platform: string }).platform === platformDid,
        );

        if (!deploy) {
          spinner.fail(chalk.red('No deployment found for this platform'));
          process.exit(1);
        }

        deployUri = deploy.uri;
      }

      await deleteSecret(platform.endpoint, deployUri, key);

      spinner.succeed(chalk.green(`Deleted secret ${key}`));
    } catch (err) {
      spinner.fail(chalk.red('Failed to delete secret'));
      console.error(err);
      process.exit(1);
    }
  });
