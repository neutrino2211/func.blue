/**
 * func status command - Check deployment status
 */

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { loadProjectConfig } from '../config/project.js';
import { getAuthenticatedAgent, getCurrentDid } from '../util/atproto.js';
import { getPlatformInfo, getDeploymentStatus } from '../util/platform.js';

export const statusCommand = new Command('status')
  .description('Check deployment status')
  .option('-c, --config <path>', 'Path to func.toml')
  .option('-p, --platform <did>', 'Platform DID')
  .option('-d, --deploy <uri>', 'Deploy URI')
  .action(async (options: { config?: string; platform?: string; deploy?: string }) => {
    const spinner = ora('Checking status...').start();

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
          console.log(chalk.gray('Run "func deploy" first'));
          process.exit(1);
        }

        deployUri = deploy.uri;
      }

      // Get status from platform
      const status = await getDeploymentStatus(platform.endpoint, deployUri);

      spinner.stop();

      // Display status
      const statusColor =
        status.status === 'active'
          ? chalk.green
          : status.status === 'pending'
            ? chalk.yellow
            : chalk.red;

      console.log();
      console.log(chalk.bold('Deployment Status'));
      console.log();
      console.log(`  Status: ${statusColor(status.status)}`);
      if (status.reason) {
        console.log(`  Reason: ${status.reason}`);
      }
      console.log(`  Deploy: ${deployUri}`);
      console.log(`  Platform: ${platformDid}`);

      if (status.effectiveLimits) {
        console.log();
        console.log(chalk.bold('Limits'));
        if (status.effectiveLimits.memoryLimitBytes) {
          console.log(
            `  Memory: ${(status.effectiveLimits.memoryLimitBytes / 1024 / 1024).toFixed(0)} MB`,
          );
        }
        if (status.effectiveLimits.timeoutMs) {
          console.log(`  Timeout: ${status.effectiveLimits.timeoutMs}ms`);
        }
        if (status.effectiveLimits.maxConcurrency) {
          console.log(`  Concurrency: ${status.effectiveLimits.maxConcurrency}`);
        }
      }

      if (status.stats) {
        console.log();
        console.log(chalk.bold('Statistics'));
        if (status.stats.totalInvocations !== undefined) {
          console.log(`  Total invocations: ${status.stats.totalInvocations}`);
        }
        if (status.stats.successfulInvocations !== undefined) {
          console.log(`  Successful: ${status.stats.successfulInvocations}`);
        }
        if (status.stats.failedInvocations !== undefined) {
          console.log(`  Failed: ${status.stats.failedInvocations}`);
        }
        if (status.stats.avgDurationMs !== undefined) {
          console.log(`  Avg duration: ${status.stats.avgDurationMs.toFixed(2)}ms`);
        }
        if (status.stats.kvBytesUsed !== undefined) {
          console.log(`  KV storage: ${(status.stats.kvBytesUsed / 1024).toFixed(2)} KB`);
        }
      }

      console.log();
    } catch (err) {
      spinner.fail(chalk.red('Failed to check status'));
      console.error(err);
      process.exit(1);
    }
  });
