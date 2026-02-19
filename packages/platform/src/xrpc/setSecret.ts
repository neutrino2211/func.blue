/**
 * blue.func.setSecret XRPC handler
 */

import type { Context } from 'hono';
import { ErrorCode, createError, validateSetSecretInput } from '@func.blue/common';
import type { ServerContext } from '../server.js';

export function createSetSecretHandler(ctx: ServerContext) {
  return async (c: Context) => {
    // Parse and validate input
    const body = await c.req.json();
    const validation = validateSetSecretInput(body);

    if (!validation.success) {
      return c.json(
        createError(ErrorCode.InvalidInput, 'Invalid input').toJSON(),
        400
      );
    }

    const { deploy, key, value } = validation.data;

    try {
      // Get deployment to verify it exists and check authorization
      const deployment = await ctx.deployments.get(deploy);
      if (!deployment) {
        return c.json(
          createError(ErrorCode.DeploymentNotFound, 'Deployment not found').toJSON(),
          404
        );
      }

      // TODO: Verify caller is the owner of the deployment
      // This would require checking the Authorization header and verifying the DID

      // Check if the key is in the allowed env keys
      if (deployment.capabilities.env && !deployment.capabilities.env.includes(key)) {
        return c.json(
          createError(ErrorCode.InvalidKey, `Key "${key}" is not declared in function capabilities`).toJSON(),
          400
        );
      }

      // Check secret limit
      const existingSecrets = await ctx.secrets.list(deploy);
      const isUpdate = existingSecrets.some((s) => s.key === key);
      if (!isUpdate && existingSecrets.length >= ctx.config.limits.maxSecretsPerDeployment) {
        return c.json(
          createError(
            ErrorCode.SecretLimitExceeded,
            `Maximum ${ctx.config.limits.maxSecretsPerDeployment} secrets per deployment`
          ).toJSON(),
          400
        );
      }

      // Store the secret
      await ctx.secrets.set(deploy, key, value);

      return c.json({ success: true });
    } catch (err) {
      console.error('SetSecret error:', err);
      return c.json(
        createError(ErrorCode.InternalError, 'Failed to set secret').toJSON(),
        500
      );
    }
  };
}
