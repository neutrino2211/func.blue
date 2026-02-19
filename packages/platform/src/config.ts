/**
 * Platform configuration
 */

import { z } from 'zod';

export const configSchema = z.object({
  // Server configuration
  server: z.object({
    port: z.number().default(3000),
    host: z.string().default('0.0.0.0'),
  }).default({}),

  // Platform identity
  platform: z.object({
    did: z.string(),
    endpoint: z.string().url(),
    name: z.string().optional(),
    description: z.string().optional(),
  }),

  // Capability limits
  limits: z.object({
    maxMemoryBytes: z.number().default(128 * 1024 * 1024), // 128 MB
    maxTimeoutMs: z.number().default(30_000), // 30 seconds
    maxWasmBytes: z.number().default(50 * 1024 * 1024), // 50 MB
    maxKvBytes: z.number().default(10 * 1024 * 1024), // 10 MB
    maxConcurrency: z.number().default(10),
    maxSecretsPerDeployment: z.number().default(20),
  }).default({}),

  // Enabled capabilities
  capabilities: z.object({
    http: z.boolean().default(true),
    kv: z.boolean().default(true),
    atproto: z.array(z.string()).default([
      'resolveHandle',
      'verifySignature',
    ]),
    nondeterministic: z.boolean().default(true),
    subscriptions: z.boolean().default(true),
    schedules: z.boolean().default(true),
  }).default({}),

  // Storage configuration
  storage: z.object({
    type: z.enum(['sqlite', 'redis']).default('sqlite'),
    sqlite: z.object({
      path: z.string().default('./data/platform.db'),
    }).default({}),
    redis: z.object({
      url: z.string().optional(),
    }).default({}),
  }).default({}),

  // WASM cache configuration
  cache: z.object({
    maxModules: z.number().default(100),
    maxSizeBytes: z.number().default(500 * 1024 * 1024), // 500 MB
  }).default({}),

  // ATProto configuration
  atproto: z.object({
    pdsUrl: z.string().url().optional(),
    identifier: z.string().optional(),
    password: z.string().optional(),
  }).default({}),

  // Jetstream configuration (for subscriptions)
  jetstream: z.object({
    url: z.string().default('wss://jetstream2.us-east.bsky.network/subscribe'),
    wantedCollections: z.array(z.string()).default([]),
  }).default({}),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  const config = {
    server: {
      port: parseInt(env.PORT ?? '3000', 10),
      host: env.HOST ?? '0.0.0.0',
    },
    platform: {
      did: env.PLATFORM_DID ?? '',
      endpoint: env.PLATFORM_ENDPOINT ?? 'http://localhost:3000',
      name: env.PLATFORM_NAME,
      description: env.PLATFORM_DESCRIPTION,
    },
    limits: {
      maxMemoryBytes: parseInt(env.MAX_MEMORY_BYTES ?? String(128 * 1024 * 1024), 10),
      maxTimeoutMs: parseInt(env.MAX_TIMEOUT_MS ?? '30000', 10),
      maxWasmBytes: parseInt(env.MAX_WASM_BYTES ?? String(50 * 1024 * 1024), 10),
      maxKvBytes: parseInt(env.MAX_KV_BYTES ?? String(10 * 1024 * 1024), 10),
      maxConcurrency: parseInt(env.MAX_CONCURRENCY ?? '10', 10),
      maxSecretsPerDeployment: parseInt(env.MAX_SECRETS ?? '20', 10),
    },
    capabilities: {
      http: env.CAPABILITY_HTTP !== 'false',
      kv: env.CAPABILITY_KV !== 'false',
      atproto: env.CAPABILITY_ATPROTO?.split(',') ?? ['resolveHandle', 'verifySignature'],
      nondeterministic: env.CAPABILITY_NONDETERMINISTIC !== 'false',
      subscriptions: env.CAPABILITY_SUBSCRIPTIONS !== 'false',
      schedules: env.CAPABILITY_SCHEDULES !== 'false',
    },
    storage: {
      type: (env.STORAGE_TYPE ?? 'sqlite') as 'sqlite' | 'redis',
      sqlite: {
        path: env.SQLITE_PATH ?? './data/platform.db',
      },
      redis: {
        url: env.REDIS_URL,
      },
    },
    cache: {
      maxModules: parseInt(env.CACHE_MAX_MODULES ?? '100', 10),
      maxSizeBytes: parseInt(env.CACHE_MAX_SIZE_BYTES ?? String(500 * 1024 * 1024), 10),
    },
    atproto: {
      pdsUrl: env.ATPROTO_PDS_URL,
      identifier: env.ATPROTO_IDENTIFIER,
      password: env.ATPROTO_PASSWORD,
    },
    jetstream: {
      url: env.JETSTREAM_URL ?? 'wss://jetstream2.us-east.bsky.network/subscribe',
      wantedCollections: env.JETSTREAM_COLLECTIONS?.split(',') ?? [],
    },
  };

  return configSchema.parse(config);
}
