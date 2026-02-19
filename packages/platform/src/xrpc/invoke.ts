/**
 * blue.func.invoke XRPC handler
 */

import type { Context } from 'hono';
import { ErrorCode, createError, validateInvokeInput } from '@func.blue/common';
import type { ServerContext } from '../server.js';

export function createInvokeHandler(ctx: ServerContext) {
  return async (c: Context) => {
    // Parse and validate input
    const body = await c.req.json();
    const validation = validateInvokeInput(body);

    if (!validation.success) {
      return c.json(
        {
          error: ErrorCode.InvalidInput,
          message: 'Invalid input',
          details: validation.error.errors,
        },
        400
      );
    }

    const { deploy, input } = validation.data;

    try {
      // Get deployment
      const deployment = await ctx.deployments.get(deploy);
      if (!deployment) {
        return c.json(
          createError(ErrorCode.DeploymentNotFound, 'Deployment not found').toJSON(),
          404
        );
      }

      if (deployment.status === 'suspended') {
        return c.json(
          createError(ErrorCode.DeploymentSuspended, 'Deployment is suspended').toJSON(),
          403
        );
      }

      if (deployment.status !== 'active') {
        return c.json(
          createError(ErrorCode.DeploymentNotFound, `Deployment status: ${deployment.status}`).toJSON(),
          404
        );
      }

      // Get secrets for this deployment
      const secrets = await ctx.secrets.list(deploy);

      // Execute the function
      const result = await ctx.executor.invoke({
        deployUri: deploy,
        wasmCid: deployment.wasmCid,
        input: input ? JSON.stringify(input) : '',
        env: Object.fromEntries(secrets.map((s) => [s.key, s.value])),
        capabilities: deployment.capabilities,
        limits: deployment.limits,
      });

      // Parse output as JSON if possible
      let output: unknown;
      try {
        output = JSON.parse(result.output);
      } catch {
        output = result.output;
      }

      return c.json({
        output,
        metrics: {
          durationMs: result.metrics.durationMs,
          memoryBytes: result.metrics.memoryBytes,
        },
      });
    } catch (err) {
      if (err instanceof Error) {
        // Check for specific error types
        if (err.message.includes('timeout') || err.message.includes('Timeout')) {
          return c.json(
            createError(ErrorCode.ExecutionTimeout, 'Function execution timed out').toJSON(),
            408
          );
        }
        if (err.message.includes('memory')) {
          return c.json(
            createError(ErrorCode.MemoryLimitExceeded, 'Memory limit exceeded').toJSON(),
            413
          );
        }
        if (err.message.includes('not allowed')) {
          return c.json(
            createError(ErrorCode.CapabilityDenied, err.message).toJSON(),
            403
          );
        }
      }

      console.error('Invoke error:', err);
      return c.json(
        createError(ErrorCode.InternalError, 'Internal error during execution').toJSON(),
        500
      );
    }
  };
}
