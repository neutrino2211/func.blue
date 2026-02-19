/**
 * Environment file (.env) parsing
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as dotenv from 'dotenv';

export interface EnvConfig {
  [key: string]: string;
}

export function loadEnvFile(envPath?: string): EnvConfig {
  const resolvedPath = envPath ?? path.join(process.cwd(), '.env');

  if (!fs.existsSync(resolvedPath)) {
    return {};
  }

  const content = fs.readFileSync(resolvedPath, 'utf-8');
  const parsed = dotenv.parse(content);

  return parsed;
}

export function filterEnvForCapabilities(
  env: EnvConfig,
  allowedKeys: string[],
): EnvConfig {
  const filtered: EnvConfig = {};
  for (const key of allowedKeys) {
    if (key in env) {
      filtered[key] = env[key]!;
    }
  }
  return filtered;
}
