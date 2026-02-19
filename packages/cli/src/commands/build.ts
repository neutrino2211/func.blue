/**
 * func build command - Compile function to WASM
 */

import { Command } from 'commander';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { execSync } from 'node:child_process';
import chalk from 'chalk';
import ora from 'ora';
import { loadProjectConfig } from '../config/project.js';

export const buildCommand = new Command('build')
  .description('Build the function to WASM')
  .option('-c, --config <path>', 'Path to func.toml')
  .option('--release', 'Build in release mode', true)
  .action(async (options: { config?: string; release: boolean }) => {
    const spinner = ora('Building function...').start();

    try {
      const config = loadProjectConfig(options.config);
      const projectDir = options.config
        ? path.dirname(options.config)
        : process.cwd();

      let wasmPath: string;

      if (config.build.language === 'rust') {
        wasmPath = await buildRust(projectDir, config.function.name, options.release);
      } else if (config.build.language === 'assemblyscript') {
        wasmPath = await buildAssemblyScript(projectDir, options.release);
      } else {
        throw new Error(`Unsupported language: ${config.build.language}`);
      }

      const stats = fs.statSync(wasmPath);
      const sizeKb = (stats.size / 1024).toFixed(2);

      spinner.succeed(chalk.green(`Built ${wasmPath}`));
      console.log(chalk.gray(`  Size: ${sizeKb} KB`));
    } catch (err) {
      spinner.fail(chalk.red('Build failed'));
      console.error(err);
      process.exit(1);
    }
  });

async function buildRust(projectDir: string, name: string, release: boolean): Promise<string> {
  const args = [
    'build',
    '--target', 'wasm32-wasi',
    release ? '--release' : '',
  ].filter(Boolean);

  try {
    execSync(`cargo ${args.join(' ')}`, {
      cwd: projectDir,
      stdio: 'inherit',
    });
  } catch {
    throw new Error('Cargo build failed');
  }

  const profile = release ? 'release' : 'debug';
  const wasmName = name.replace(/-/g, '_');
  const wasmPath = path.join(
    projectDir,
    'target',
    'wasm32-wasi',
    profile,
    `${wasmName}.wasm`,
  );

  if (!fs.existsSync(wasmPath)) {
    throw new Error(`WASM file not found at ${wasmPath}`);
  }

  return wasmPath;
}

async function buildAssemblyScript(projectDir: string, release: boolean): Promise<string> {
  const target = release ? 'release' : 'debug';

  try {
    execSync(`npm run asbuild:${target}`, {
      cwd: projectDir,
      stdio: 'inherit',
    });
  } catch {
    throw new Error('AssemblyScript build failed');
  }

  const wasmPath = path.join(projectDir, 'build', `${target}.wasm`);

  if (!fs.existsSync(wasmPath)) {
    throw new Error(`WASM file not found at ${wasmPath}`);
  }

  return wasmPath;
}
