#!/usr/bin/env node
/**
 * Development server for func.blue platform
 *
 * Run with: pnpm dev
 *
 * This starts the platform in mock mode without requiring ATProto.
 * You can deploy WASM files directly via the REST API.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { createEngine } from '@func.blue/wasmtime-napi';
import { loadConfig } from './config.js';
import { createServer } from './server.js';
import { Executor } from './runtime/executor.js';
import { WasmCache } from './runtime/cache.js';
import { MemoryDeploymentStore } from './storage/deployments.js';
import { MemorySecretsStore } from './storage/secrets.js';
import { MemoryKvStore } from './storage/kv.js';
import { MockBlobFetcher, createMockDeployment } from './mock/index.js';

async function main(): Promise<void> {
  console.log('Starting func.blue platform in DEVELOPMENT mode...');
  console.log('');
  console.log('This mode does NOT require ATProto connection.');
  console.log('Deploy WASM files directly via the /dev/* endpoints.');
  console.log('');

  // Load config with defaults for dev
  const config = loadConfig({
    PORT: process.env.PORT ?? '3000',
    PLATFORM_DID: 'did:plc:dev-platform',
    PLATFORM_ENDPOINT: `http://localhost:${process.env.PORT ?? '3000'}`,
    PLATFORM_NAME: 'func.blue Dev Platform',
  });

  // Initialize WASM engine
  const engine = createEngine({
    parallelCompilation: true,
    wasmSimd: true,
    wasmBulkMemory: true,
    wasmMultiValue: true,
    wasmReferenceTypes: true,
  });

  // Initialize storage
  const deployments = new MemoryDeploymentStore();
  const secrets = new MemorySecretsStore();
  const kv = new MemoryKvStore();

  // Initialize mock blob fetcher
  const blobFetcher = new MockBlobFetcher();

  // Initialize WASM cache
  const cache = new WasmCache(config, engine, blobFetcher);

  // Initialize executor
  const executor = new Executor(config, cache, kv);

  // Create main server
  const mainApp = createServer({
    config,
    executor,
    secrets,
    deployments,
  });

  // Create dev endpoints app
  const devApp = new Hono();
  devApp.use('*', cors());

  // Dev endpoint: Deploy a WASM file directly
  devApp.post('/dev/deploy', async (c) => {
    const formData = await c.req.formData();
    const wasmFile = formData.get('wasm') as File | null;
    const name = formData.get('name') as string | null;
    const capabilitiesJson = formData.get('capabilities') as string | null;

    if (!wasmFile) {
      return c.json({ error: 'Missing wasm file' }, 400);
    }

    const funcName = name ?? wasmFile.name.replace('.wasm', '');
    const deployUri = `at://did:plc:dev-user/blue.func.deploy/${funcName}`;
    const cid = `dev-${funcName}-${Date.now()}`;

    // Read WASM bytes and save to temp file
    const wasmBytes = Buffer.from(await wasmFile.arrayBuffer());
    const tempDir = path.join(process.cwd(), '.func-dev');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
    const wasmPath = path.join(tempDir, `${cid}.wasm`);
    fs.writeFileSync(wasmPath, wasmBytes);

    // Register with blob fetcher
    blobFetcher.register(cid, wasmPath);

    // Parse capabilities
    let capabilities = {};
    if (capabilitiesJson) {
      try {
        capabilities = JSON.parse(capabilitiesJson);
      } catch {
        return c.json({ error: 'Invalid capabilities JSON' }, 400);
      }
    }

    // Create mock deployment
    const deployment = createMockDeployment(deployUri, {
      name: funcName,
      wasmPath,
      capabilities,
    });
    deployment.wasmCid = cid;

    await deployments.set(deployment);

    // Preload the module
    try {
      await cache.preload(cid);
    } catch (err) {
      return c.json({
        error: 'Failed to load WASM',
        details: err instanceof Error ? err.message : String(err),
      }, 400);
    }

    console.log(`Deployed: ${funcName} -> ${deployUri}`);

    return c.json({
      success: true,
      deployUri,
      name: funcName,
      cid,
      invokeUrl: `/xrpc/blue.func.invoke`,
      invokeBody: { deploy: deployUri, input: {} },
    });
  });

  // Dev endpoint: List deployments
  devApp.get('/dev/deployments', async (c) => {
    const all = await deployments.list();
    return c.json({
      deployments: all.map((d) => ({
        deployUri: d.deployUri,
        name: d.deployUri.split('/').pop(),
        status: d.status,
        wasmCid: d.wasmCid,
      })),
    });
  });

  // Dev endpoint: Set a secret
  devApp.post('/dev/secrets', async (c) => {
    const body = await c.req.json();
    const { deploy, key, value } = body as { deploy?: string; key?: string; value?: string };

    if (!deploy || !key || !value) {
      return c.json({ error: 'Missing deploy, key, or value' }, 400);
    }

    await secrets.set(deploy, key, value);
    return c.json({ success: true });
  });

  // Combine apps
  const app = new Hono();
  app.route('/', mainApp);
  app.route('/', devApp);

  // Start server
  const port = config.server.port;
  serve({
    fetch: app.fetch,
    port,
    hostname: '0.0.0.0',
  });

  console.log(`Platform running at http://localhost:${port}`);
  console.log('');
  console.log('Quick start:');
  console.log('');
  console.log('  # Deploy a WASM file:');
  console.log(`  curl -F "wasm=@path/to/function.wasm" http://localhost:${port}/dev/deploy`);
  console.log('');
  console.log('  # Invoke the function:');
  console.log(`  curl -X POST http://localhost:${port}/xrpc/blue.func.invoke \\`);
  console.log('    -H "Content-Type: application/json" \\');
  console.log('    -d \'{"deploy":"at://did:plc:dev-user/blue.func.deploy/function","input":{"name":"World"}}\'');
  console.log('');
  console.log('  # List deployments:');
  console.log(`  curl http://localhost:${port}/dev/deployments`);
  console.log('');
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
