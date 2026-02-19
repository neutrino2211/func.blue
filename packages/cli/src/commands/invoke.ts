/**
 * func invoke command - Manually invoke a deployed function
 */

import { Command } from 'commander';
import * as fs from 'node:fs';
import chalk from 'chalk';
import ora from 'ora';
import { loadProjectConfig } from '../config/project.js';
import { getAuthenticatedAgent, getCurrentDid } from '../util/atproto.js';
import { getPlatformInfo, invokeFunction } from '../util/platform.js';

export const invokeCommand = new Command('invoke')
  .description('Invoke a deployed function')
  .option('-c, --config <path>', 'Path to func.toml')
  .option('-p, --platform <did>', 'Platform DID')
  .option('-d, --deploy <uri>', 'Deploy URI')
  .option('-i, --input <json>', 'Input JSON')
  .option('-f, --input-file <path>', 'Input JSON file')
  .action(
    async (options: {
      config?: string;
      platform?: string;
      deploy?: string;
      input?: string;
      inputFile?: string;
    }) => {
      const spinner = ora('Invoking function...').start();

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

        // Parse input
        let input: unknown = undefined;
        if (options.inputFile) {
          const content = fs.readFileSync(options.inputFile, 'utf-8');
          input = JSON.parse(content);
        } else if (options.input) {
          input = JSON.parse(options.input);
        }

        // Invoke the function
        spinner.text = 'Executing function...';
        const result = await invokeFunction(platform.endpoint, deployUri, input);

        spinner.succeed(chalk.green('Function executed'));
        console.log();
        console.log(chalk.bold('Output:'));
        console.log(JSON.stringify(result.output, null, 2));
        console.log();
        console.log(chalk.gray(`Duration: ${result.metrics.durationMs}ms`));
        if (result.metrics.memoryBytes) {
          console.log(chalk.gray(`Memory: ${(result.metrics.memoryBytes / 1024).toFixed(2)} KB`));
        }
      } catch (err) {
        spinner.fail(chalk.red('Invocation failed'));
        console.error(err);
        process.exit(1);
      }
    },
  );
