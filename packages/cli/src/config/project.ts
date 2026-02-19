/**
 * Project configuration (func.toml) parsing
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import toml from 'toml';

export interface FunctionConfig {
  name: string;
  description?: string;
}

export interface CapabilitiesConfig {
  http?: string[];
  kv?: { maxBytes?: number };
  atproto?: string[];
  env?: string[];
  nondeterministic?: boolean;
}

export interface BuildConfig {
  language: 'rust' | 'assemblyscript';
  entry?: string;
  target?: string;
}

export interface DeployConfig {
  platform?: string;
  alias?: string;
}

export interface ProjectConfig {
  function: FunctionConfig;
  capabilities?: CapabilitiesConfig;
  build: BuildConfig;
  deploy?: DeployConfig;
}

const DEFAULT_CONFIG_FILE = 'func.toml';

export function findProjectConfig(startDir: string = process.cwd()): string | null {
  let currentDir = startDir;
  while (true) {
    const configPath = path.join(currentDir, DEFAULT_CONFIG_FILE);
    if (fs.existsSync(configPath)) {
      return configPath;
    }
    const parentDir = path.dirname(currentDir);
    if (parentDir === currentDir) {
      return null;
    }
    currentDir = parentDir;
  }
}

export function loadProjectConfig(configPath?: string): ProjectConfig {
  const resolvedPath = configPath ?? findProjectConfig();
  if (!resolvedPath) {
    throw new Error('No func.toml found in current directory or any parent directory');
  }

  const content = fs.readFileSync(resolvedPath, 'utf-8');
  const config = toml.parse(content) as ProjectConfig;

  // Validate required fields
  if (!config.function?.name) {
    throw new Error('Missing required field: function.name');
  }
  if (!config.build?.language) {
    throw new Error('Missing required field: build.language');
  }

  return config;
}

export function createDefaultConfig(name: string, language: 'rust' | 'assemblyscript'): string {
  const template = `[function]
name = "${name}"
description = "A func.blue function"

[capabilities]
# http = ["api.example.com"]
# kv = { maxBytes = 1048576 }
# atproto = ["resolveHandle", "verifySignature"]
# env = ["API_KEY"]
# nondeterministic = false

[build]
language = "${language}"
${language === 'rust' ? 'entry = "src/lib.rs"' : 'entry = "assembly/index.ts"'}

[deploy]
# platform = "did:plc:platform123"
# alias = "my-function"
`;

  return template;
}
