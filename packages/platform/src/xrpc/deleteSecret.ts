/**
 * blue.func.deleteSecret XRPC handler
 */

import type { Context } from 'hono';
import { ErrorCode, createError } from '@func.blue/common';
import type { ServerContext } from '../server.js';

export function createDeleteSecretHandler(ctx: ServerContext) {
  return async (c: Context) => {
    // Parse input
    const body = await c.req.json();
    const { deploy, key } = body as { deploy?: string; key?: string };

    if (!deploy || !key) {
      return c.json(
        createError(ErrorCode.InvalidInput, 'Missing deploy or key').toJSON(),
        400
      );
    }

    try {
      // Get deployment to verify it exists
      const deployment = await ctx.deployments.get(deploy);
      if (!deployment) {
        return c.json(
          createError(ErrorCode.DeploymentNotFound, 'Deployment not found').toJSON(),
          404
        );
      }

      // TODO: Verify caller is the owner of the deployment

      // Delete the secret
      const deleted = await ctx.secrets.delete(deploy, key);

      if (!deleted) {
        return c.json(
          createError(ErrorCode.SecretNotFound, 'Secret not found').toJSON(),
          404
        );
      }

      return c.json({ success: true });
    } catch (err) {
      console.error('DeleteSecret error:', err);
      return c.json(
        createError(ErrorCode.InternalError, 'Failed to delete secret').toJSON(),
        500
      );
    }
  };
}
