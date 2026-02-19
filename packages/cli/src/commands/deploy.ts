/**
 * func deploy command - Deploy function to a platform
 */

import { Command } from 'commander';
import * as fs from 'node:fs';
import * as path from 'node:path';
import chalk from 'chalk';
import ora from 'ora';
import { CID } from 'multiformats/cid';
import * as raw from 'multiformats/codecs/raw';
import { sha256 } from 'multiformats/hashes/sha2';
import { loadProjectConfig } from '../config/project.js';
import { getAuthenticatedAgent, getCurrentDid } from '../util/atproto.js';
import { getPlatformInfo } from '../util/platform.js';

export const deployCommand = new Command('deploy')
  .description('Deploy function to a platform')
  .option('-c, --config <path>', 'Path to func.toml')
  .option('-p, --platform <did>', 'Platform DID to deploy to')
  .option('--wasm <path>', 'Path to WASM file (defaults to build output)')
  .action(async (options: { config?: string; platform?: string; wasm?: string }) => {
    const spinner = ora('Deploying function...').start();

    try {
      const config = loadProjectConfig(options.config);
      const projectDir = options.config
        ? path.dirname(options.config)
        : process.cwd();

      // Determine platform
      const platformDid = options.platform ?? config.deploy?.platform;
      if (!platformDid) {
        spinner.fail(chalk.red('No platform specified'));
        console.log(chalk.gray('Specify a platform with --platform or in func.toml'));
        process.exit(1);
      }

      // Find WASM file
      let wasmPath = options.wasm;
      if (!wasmPath) {
        // Try to find build output
        if (config.build.language === 'rust') {
          const wasmName = config.function.name.replace(/-/g, '_');
          wasmPath = path.join(projectDir, 'target', 'wasm32-wasi', 'release', `${wasmName}.wasm`);
        } else {
          wasmPath = path.join(projectDir, 'build', 'release.wasm');
        }
      }

      if (!fs.existsSync(wasmPath)) {
        spinner.fail(chalk.red(`WASM file not found: ${wasmPath}`));
        console.log(chalk.gray('Run "func build" first'));
        process.exit(1);
      }

      spinner.text = 'Authenticating...';

      // Get authenticated agent
      const agent = await getAuthenticatedAgent();
      const userDid = getCurrentDid();
      if (!userDid) {
        throw new Error('Not authenticated');
      }

      // Get platform info
      spinner.text = 'Checking platform...';
      const platform = await getPlatformInfo(agent, platformDid);
      if (!platform) {
        spinner.fail(chalk.red(`Platform not found: ${platformDid}`));
        process.exit(1);
      }

      // Read and upload WASM blob
      spinner.text = 'Uploading WASM...';
      const wasmBytes = fs.readFileSync(wasmPath);

      // Calculate CID
      const hash = await sha256.digest(wasmBytes);
      const cid = CID.create(1, raw.code, hash);
      const cidString = cid.toString();

      // Upload blob to PDS
      const uploadResponse = await agent.api.com.atproto.repo.uploadBlob(wasmBytes, {
        encoding: 'application/wasm',
      });

      // Create or update function definition
      spinner.text = 'Creating function definition...';

      const defRecord = {
        $type: 'blue.func.def',
        name: config.function.name,
        description: config.function.description,
        wasmCid: cidString,
        capabilities: {
          http: config.capabilities?.http
            ? { allowedHosts: config.capabilities.http }
            : undefined,
          kv: config.capabilities?.kv,
          atproto: config.capabilities?.atproto
            ? { operations: config.capabilities.atproto }
            : undefined,
          env: config.capabilities?.env,
          nondeterministic: config.capabilities?.nondeterministic,
        },
        createdAt: new Date().toISOString(),
      };

      // Check if def already exists
      let defUri: string;
      try {
        const existingDefs = await agent.api.com.atproto.repo.listRecords({
          repo: userDid,
          collection: 'blue.func.def',
          limit: 100,
        });

        const existingDef = existingDefs.data.records.find(
          (r) => (r.value as { name: string }).name === config.function.name,
        );

        if (existingDef) {
          // Update existing
          await agent.api.com.atproto.repo.putRecord({
            repo: userDid,
            collection: 'blue.func.def',
            rkey: existingDef.uri.split('/').pop()!,
            record: defRecord,
          });
          defUri = existingDef.uri;
        } else {
          // Create new
          const createResponse = await agent.api.com.atproto.repo.createRecord({
            repo: userDid,
            collection: 'blue.func.def',
            record: defRecord,
          });
          defUri = createResponse.data.uri;
        }
      } catch (err) {
        // Create new if list fails
        const createResponse = await agent.api.com.atproto.repo.createRecord({
          repo: userDid,
          collection: 'blue.func.def',
          record: defRecord,
        });
        defUri = createResponse.data.uri;
      }

      // Create deploy record
      spinner.text = 'Creating deployment...';

      const deployRecord = {
        $type: 'blue.func.deploy',
        def: defUri,
        platform: platformDid,
        alias: config.deploy?.alias,
        createdAt: new Date().toISOString(),
      };

      const deployResponse = await agent.api.com.atproto.repo.createRecord({
        repo: userDid,
        collection: 'blue.func.deploy',
        record: deployRecord,
      });

      spinner.succeed(chalk.green('Function deployed!'));
      console.log();
      console.log(chalk.gray('Definition:'), defUri);
      console.log(chalk.gray('Deployment:'), deployResponse.data.uri);
      console.log(chalk.gray('Platform:'), platformDid);
      console.log(chalk.gray('WASM CID:'), cidString);
      console.log();
      console.log(chalk.gray('The platform will process your deployment shortly.'));
      console.log(chalk.gray(`Run "func status" to check deployment status.`));
    } catch (err) {
      spinner.fail(chalk.red('Deployment failed'));
      console.error(err);
      process.exit(1);
    }
  });
