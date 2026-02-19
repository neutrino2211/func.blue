/**
 * Platform discovery and interaction utilities
 */

import type { AtpAgent } from '@atproto/api';
import type { FuncPlatform } from '@func.blue/common';

export interface PlatformInfo extends FuncPlatform {
  did: string;
}

/**
 * Get platform info by DID
 */
export async function getPlatformInfo(
  agent: AtpAgent,
  platformDid: string,
): Promise<PlatformInfo | null> {
  try {
    const response = await agent.api.com.atproto.repo.getRecord({
      repo: platformDid,
      collection: 'blue.func.platform',
      rkey: 'self',
    });

    const record = response.data.value as FuncPlatform;
    return {
      ...record,
      did: platformDid,
    };
  } catch {
    return null;
  }
}

/**
 * Search for platforms (simplified - would use app view in production)
 */
export async function searchPlatforms(
  _agent: AtpAgent,
  _query?: string,
): Promise<PlatformInfo[]> {
  // In production, this would search an index of platforms
  // For now, return an empty list
  console.log('Platform search not yet implemented');
  return [];
}

/**
 * Invoke a function on a platform
 */
export async function invokeFunction(
  platformEndpoint: string,
  deployUri: string,
  input?: unknown,
): Promise<{ output: unknown; metrics: { durationMs: number; memoryBytes?: number } }> {
  const response = await fetch(`${platformEndpoint}/xrpc/blue.func.invoke`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      deploy: deployUri,
      input,
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message ?? `Invocation failed with status ${response.status}`);
  }

  return response.json();
}

/**
 * Get deployment status from a platform
 */
export async function getDeploymentStatus(
  platformEndpoint: string,
  deployUri: string,
): Promise<{
  status: string;
  deployment?: string;
  reason?: string;
  effectiveLimits?: { memoryLimitBytes?: number; timeoutMs?: number; maxConcurrency?: number };
  stats?: {
    totalInvocations?: number;
    successfulInvocations?: number;
    failedInvocations?: number;
    avgDurationMs?: number;
    kvBytesUsed?: number;
  };
}> {
  const url = new URL(`${platformEndpoint}/xrpc/blue.func.getPlatformStatus`);
  url.searchParams.set('deploy', deployUri);

  const response = await fetch(url.toString());

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message ?? `Status check failed with status ${response.status}`);
  }

  return response.json();
}

/**
 * Set a secret on a platform
 */
export async function setSecret(
  platformEndpoint: string,
  deployUri: string,
  key: string,
  value: string,
): Promise<void> {
  const response = await fetch(`${platformEndpoint}/xrpc/blue.func.setSecret`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      deploy: deployUri,
      key,
      value,
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message ?? `Set secret failed with status ${response.status}`);
  }
}

/**
 * Delete a secret from a platform
 */
export async function deleteSecret(
  platformEndpoint: string,
  deployUri: string,
  key: string,
): Promise<void> {
  const response = await fetch(`${platformEndpoint}/xrpc/blue.func.deleteSecret`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      deploy: deployUri,
      key,
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message ?? `Delete secret failed with status ${response.status}`);
  }
}
