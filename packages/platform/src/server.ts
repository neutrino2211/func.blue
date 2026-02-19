/**
 * HTTP server setup using Hono
 */

import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import type { Config } from './config.js';
import type { Executor } from './runtime/executor.js';
import type { SecretsStore } from './storage/secrets.js';
import type { DeploymentStore } from './storage/deployments.js';
import { createInvokeHandler } from './xrpc/invoke.js';
import { createGetPlatformStatusHandler } from './xrpc/getPlatformStatus.js';
import { createSetSecretHandler } from './xrpc/setSecret.js';
import { createDeleteSecretHandler } from './xrpc/deleteSecret.js';

export interface ServerContext {
  config: Config;
  executor: Executor;
  secrets: SecretsStore;
  deployments: DeploymentStore;
}

export function createServer(ctx: ServerContext): Hono {
  const app = new Hono();

  // Middleware
  app.use('*', cors());
  app.use('*', logger());

  // Health check
  app.get('/health', (c) => c.json({ status: 'ok' }));

  // Platform info
  app.get('/', (c) =>
    c.json({
      name: ctx.config.platform.name ?? 'func.blue platform',
      description: ctx.config.platform.description,
      did: ctx.config.platform.did,
      capabilities: ctx.config.capabilities,
      limits: ctx.config.limits,
    })
  );

  // XRPC endpoints
  app.post('/xrpc/blue.func.invoke', createInvokeHandler(ctx));
  app.get('/xrpc/blue.func.getPlatformStatus', createGetPlatformStatusHandler(ctx));
  app.post('/xrpc/blue.func.setSecret', createSetSecretHandler(ctx));
  app.post('/xrpc/blue.func.deleteSecret', createDeleteSecretHandler(ctx));

  // Error handler
  app.onError((err, c) => {
    console.error('Server error:', err);
    return c.json(
      {
        error: 'InternalError',
        message: err.message,
      },
      500
    );
  });

  // 404 handler
  app.notFound((c) =>
    c.json(
      {
        error: 'NotFound',
        message: 'Endpoint not found',
      },
      404
    )
  );

  return app;
}
