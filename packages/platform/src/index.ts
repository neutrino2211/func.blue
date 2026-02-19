#!/usr/bin/env node
/**
 * func.blue Platform Server
 *
 * A decentralized WASM execution platform for the AT Protocol.
 */

import { serve } from '@hono/node-server';
import { AtpAgent } from '@atproto/api';
import { createEngine } from '@func.blue/wasmtime-napi';
import { loadConfig } from './config.js';
import { createServer } from './server.js';
import { Executor } from './runtime/executor.js';
import { WasmCache } from './runtime/cache.js';
import { MemoryDeploymentStore } from './storage/deployments.js';
import { MemorySecretsStore } from './storage/secrets.js';
import { MemoryKvStore } from './storage/kv.js';
import { DeployWatcher } from './watchers/deploy.js';
import { SubscriptionWatcher } from './watchers/subscription.js';
import { ScheduleWatcher } from './watchers/schedule.js';
import { JetstreamClient } from './events/jetstream.js';
import { EventRouter } from './events/router.js';
import { CronScheduler } from './scheduler/cron.js';

async function main(): Promise<void> {
  console.log('Starting func.blue platform...');

  // Load configuration
  const config = loadConfig();
  console.log('Configuration loaded:', {
    endpoint: config.platform.endpoint,
    did: config.platform.did,
  });

  // Initialize ATProto agent if configured
  let atpAgent: AtpAgent | undefined;
  if (config.atproto.pdsUrl && config.atproto.identifier && config.atproto.password) {
    atpAgent = new AtpAgent({ service: config.atproto.pdsUrl });
    await atpAgent.login({
      identifier: config.atproto.identifier,
      password: config.atproto.password,
    });
    console.log('ATProto agent logged in');
  }

  // Initialize WASM engine
  const engine = createEngine({
    parallelCompilation: true,
    wasmSimd: true,
    wasmBulkMemory: true,
    wasmMultiValue: true,
    wasmReferenceTypes: true,
  });
  console.log('WASM engine initialized');

  // Initialize storage
  const deployments = new MemoryDeploymentStore();
  const secrets = new MemorySecretsStore();
  const kv = new MemoryKvStore();

  // Initialize blob fetcher (placeholder - would fetch from PDS in production)
  const blobFetcher = {
    async fetch(cid: string): Promise<Buffer> {
      // In production, this would fetch from the user's PDS
      // For now, throw an error
      throw new Error(`Blob fetcher not implemented for CID: ${cid}`);
    },
  };

  // Initialize WASM cache
  const cache = new WasmCache(config, engine, blobFetcher);

  // Initialize executor
  const executor = new Executor(config, cache, kv);

  // Initialize event router
  const router = new EventRouter({
    executor,
    deployments,
    secrets,
  });

  // Initialize cron scheduler
  const scheduler = new CronScheduler({
    executor,
    deployments,
    secrets,
  });

  // Initialize watchers
  const deployWatcher = new DeployWatcher({
    config,
    deployments,
    cache,
    blobFetcher,
    atpAgent,
  });

  const subscriptionWatcher = new SubscriptionWatcher({
    config,
    deployments,
    router,
  });

  const scheduleWatcher = new ScheduleWatcher({
    config,
    deployments,
    scheduler,
  });

  // Initialize Jetstream client
  const jetstream = new JetstreamClient({
    config,
    router,
  });

  // Create HTTP server
  const app = createServer({
    config,
    executor,
    secrets,
    deployments,
  });

  // Start components
  if (config.capabilities.subscriptions) {
    jetstream.start();
    subscriptionWatcher.start();
  }

  if (config.capabilities.schedules) {
    scheduleWatcher.start();
  }

  deployWatcher.start();

  // Start HTTP server
  const server = serve({
    fetch: app.fetch,
    port: config.server.port,
    hostname: config.server.host,
  });

  console.log(`Platform server listening on ${config.server.host}:${config.server.port}`);

  // Graceful shutdown
  const shutdown = async (): Promise<void> => {
    console.log('Shutting down...');

    deployWatcher.stop();
    subscriptionWatcher.stop();
    scheduleWatcher.stop();
    jetstream.stop();
    scheduler.stopAll();

    server.close();
    console.log('Shutdown complete');
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});

export * from './config.js';
export * from './server.js';
export * from './runtime/executor.js';
export * from './runtime/cache.js';
export * from './storage/deployments.js';
export * from './storage/secrets.js';
export * from './storage/kv.js';
export * from './watchers/deploy.js';
export * from './watchers/subscription.js';
export * from './watchers/schedule.js';
export * from './events/jetstream.js';
export * from './events/router.js';
export * from './scheduler/cron.js';
