/**
 * func init command - Initialize a new function project
 */

import { Command } from 'commander';
import * as fs from 'node:fs';
import * as path from 'node:path';
import chalk from 'chalk';
import ora from 'ora';
import { createDefaultConfig } from '../config/project.js';

export const initCommand = new Command('init')
  .description('Initialize a new function project')
  .argument('[name]', 'Function name', 'my-function')
  .option('-l, --language <language>', 'Programming language (rust, assemblyscript)', 'rust')
  .option('-d, --directory <dir>', 'Target directory')
  .action(async (name: string, options: { language: string; directory?: string }) => {
    const spinner = ora('Initializing function project...').start();

    try {
      const language = options.language as 'rust' | 'assemblyscript';
      if (language !== 'rust' && language !== 'assemblyscript') {
        spinner.fail(chalk.red(`Unsupported language: ${options.language}`));
        console.log(chalk.gray('Supported languages: rust, assemblyscript'));
        process.exit(1);
      }

      const targetDir = options.directory ?? name;
      const fullPath = path.resolve(targetDir);

      // Create directory if it doesn't exist
      if (!fs.existsSync(fullPath)) {
        fs.mkdirSync(fullPath, { recursive: true });
      }

      // Create func.toml
      const configContent = createDefaultConfig(name, language);
      fs.writeFileSync(path.join(fullPath, 'func.toml'), configContent);

      // Create .env.example
      fs.writeFileSync(
        path.join(fullPath, '.env.example'),
        '# Add your secrets here\n# API_KEY=your-api-key\n',
      );

      // Create language-specific files
      if (language === 'rust') {
        await initRustProject(fullPath, name);
      } else {
        await initAssemblyScriptProject(fullPath, name);
      }

      // Create .gitignore
      fs.writeFileSync(
        path.join(fullPath, '.gitignore'),
        `# Build artifacts
target/
*.wasm

# Environment
.env
.env.local

# IDE
.idea/
.vscode/
`,
      );

      spinner.succeed(chalk.green(`Function project initialized at ${fullPath}`));
      console.log();
      console.log(chalk.gray('Next steps:'));
      console.log(chalk.gray(`  cd ${targetDir}`));
      console.log(chalk.gray('  func build'));
      console.log(chalk.gray('  func deploy'));
    } catch (err) {
      spinner.fail(chalk.red('Failed to initialize project'));
      console.error(err);
      process.exit(1);
    }
  });

async function initRustProject(targetDir: string, name: string): Promise<void> {
  const srcDir = path.join(targetDir, 'src');
  fs.mkdirSync(srcDir, { recursive: true });

  // Create Cargo.toml
  const cargoToml = `[package]
name = "${name.replace(/-/g, '_')}"
version = "0.1.0"
edition = "2021"

[lib]
crate-type = ["cdylib"]

[dependencies]
blue-func-sdk = "0.1"
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"

[profile.release]
lto = true
opt-level = "z"
`;
  fs.writeFileSync(path.join(targetDir, 'Cargo.toml'), cargoToml);

  // Create src/lib.rs
  const libRs = `use blue_func_sdk::{Input, Output};
use serde::{Deserialize, Serialize};

#[derive(Deserialize)]
struct Request {
    name: Option<String>,
}

#[derive(Serialize)]
struct Response {
    greeting: String,
}

#[blue_func_sdk::main]
fn handler(input: Input) -> Output {
    let request: Request = input.json().unwrap_or(Request { name: None });
    let name = request.name.unwrap_or_else(|| "World".to_string());

    Output::json(&Response {
        greeting: format!("Hello, {}!", name),
    })
}
`;
  fs.writeFileSync(path.join(srcDir, 'lib.rs'), libRs);
}

async function initAssemblyScriptProject(targetDir: string, name: string): Promise<void> {
  const assemblyDir = path.join(targetDir, 'assembly');
  fs.mkdirSync(assemblyDir, { recursive: true });

  // Create package.json
  const packageJson = {
    name,
    version: '0.1.0',
    scripts: {
      'asbuild:debug': 'asc assembly/index.ts --target debug',
      'asbuild:release': 'asc assembly/index.ts --target release',
      build: 'npm run asbuild:release',
    },
    devDependencies: {
      assemblyscript: '^0.27.0',
      '@func.blue/sdk-assemblyscript': 'workspace:*',
    },
  };
  fs.writeFileSync(path.join(targetDir, 'package.json'), JSON.stringify(packageJson, null, 2));

  // Create asconfig.json
  const asconfig = {
    targets: {
      debug: {
        outFile: 'build/debug.wasm',
        textFile: 'build/debug.wat',
        sourceMap: true,
        debug: true,
      },
      release: {
        outFile: 'build/release.wasm',
        textFile: 'build/release.wat',
        sourceMap: true,
        optimizeLevel: 3,
        shrinkLevel: 2,
        noAssert: true,
      },
    },
    options: {
      bindings: 'raw',
    },
  };
  fs.writeFileSync(path.join(targetDir, 'asconfig.json'), JSON.stringify(asconfig, null, 2));

  // Create assembly/index.ts
  const indexTs = `import { readInput, writeOutput, JSON } from "@func.blue/sdk-assemblyscript";

class Request {
  name: string | null = null;
}

class Response {
  greeting: string = "";
}

export function handler(): void {
  const input = readInput();
  const request = JSON.parse<Request>(input);
  const name = request.name ?? "World";

  const response = new Response();
  response.greeting = "Hello, " + name + "!";

  writeOutput(JSON.stringify(response));
}
`;
  fs.writeFileSync(path.join(assemblyDir, 'index.ts'), indexTs);
}
