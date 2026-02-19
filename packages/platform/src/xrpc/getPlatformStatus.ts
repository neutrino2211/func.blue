/**
 * blue.func.getPlatformStatus XRPC handler
 */

import type { Context } from 'hono';
import { ErrorCode, createError } from '@func.blue/common';
import type { ServerContext } from '../server.js';

export function createGetPlatformStatusHandler(ctx: ServerContext) {
  return async (c: Context) => {
    const deploy = c.req.query('deploy');

    if (!deploy) {
      return c.json(
        createError(ErrorCode.InvalidInput, 'Missing deploy parameter').toJSON(),
        400
      );
    }

    try {
      const deployment = await ctx.deployments.get(deploy);

      if (!deployment) {
        return c.json({
          status: 'unknown',
        });
      }

      const stats = await ctx.deployments.getStats(deploy);

      return c.json({
        status: deployment.status,
        deployment: deployment.deploymentUri,
        reason: deployment.reason,
        effectiveLimits: deployment.limits,
        stats: stats
          ? {
              totalInvocations: stats.totalInvocations,
              successfulInvocations: stats.successfulInvocations,
              failedInvocations: stats.failedInvocations,
              avgDurationMs: stats.avgDurationMs,
              kvBytesUsed: stats.kvBytesUsed,
            }
          : undefined,
      });
    } catch (err) {
      console.error('GetPlatformStatus error:', err);
      return c.json(
        createError(ErrorCode.InternalError, 'Failed to get deployment status').toJSON(),
        500
      );
    }
  };
}
