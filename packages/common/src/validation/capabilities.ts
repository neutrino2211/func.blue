/**
 * Capability matching utilities
 *
 * A platform's capabilities must be a superset of a function's requirements.
 */

import type {
  Capabilities,
  PlatformCapabilities,
  PlatformLimits,
  AtprotoOperation,
} from '../types/records.js';

export interface CapabilityMatchResult {
  compatible: boolean;
  missingCapabilities: string[];
  warnings: string[];
}

/**
 * Check if a platform's capabilities are a superset of a function's required capabilities.
 */
export function matchCapabilities(
  required: Capabilities,
  platform: PlatformCapabilities,
  limits: PlatformLimits,
): CapabilityMatchResult {
  const missingCapabilities: string[] = [];
  const warnings: string[] = [];

  // Check HTTP capability
  if (required.http) {
    if (!platform.http) {
      missingCapabilities.push('http');
    }
  }

  // Check KV capability
  if (required.kv) {
    if (!platform.kv) {
      missingCapabilities.push('kv');
    } else if (
      required.kv.maxBytes !== undefined &&
      limits.maxKvBytes !== undefined &&
      required.kv.maxBytes > limits.maxKvBytes
    ) {
      warnings.push(
        `Function requests ${required.kv.maxBytes} bytes of KV storage, ` +
          `but platform limit is ${limits.maxKvBytes}`,
      );
    }
  }

  // Check ATProto capability
  if (required.atproto?.operations?.length) {
    if (!platform.atproto?.length) {
      missingCapabilities.push('atproto');
    } else {
      const platformOps = new Set(platform.atproto);
      const missingOps = required.atproto.operations.filter(
        (op) => !platformOps.has(op),
      );
      if (missingOps.length > 0) {
        missingCapabilities.push(`atproto operations: ${missingOps.join(', ')}`);
      }
    }
  }

  // Check nondeterministic capability
  if (required.nondeterministic && !platform.nondeterministic) {
    missingCapabilities.push('nondeterministic');
  }

  return {
    compatible: missingCapabilities.length === 0,
    missingCapabilities,
    warnings,
  };
}

/**
 * Check if a host is allowed by the HTTP capability configuration.
 */
export function isHostAllowed(host: string, allowedHosts: string[]): boolean {
  // Normalize the host
  const normalizedHost = host.toLowerCase();

  for (const pattern of allowedHosts) {
    const normalizedPattern = pattern.toLowerCase();

    // Exact match
    if (normalizedHost === normalizedPattern) {
      return true;
    }

    // Wildcard subdomain match (e.g., *.example.com)
    if (normalizedPattern.startsWith('*.')) {
      const baseDomain = normalizedPattern.slice(2);
      if (normalizedHost === baseDomain || normalizedHost.endsWith(`.${baseDomain}`)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Check if an ATProto operation is allowed by the capability configuration.
 */
export function isAtprotoOperationAllowed(
  operation: AtprotoOperation,
  allowedOperations: AtprotoOperation[],
): boolean {
  return allowedOperations.includes(operation);
}

/**
 * Check if an environment variable key is allowed by the capability configuration.
 */
export function isEnvKeyAllowed(key: string, allowedKeys: string[]): boolean {
  return allowedKeys.includes(key);
}

/**
 * Compute the effective limits for a deployment.
 */
export function computeEffectiveLimits(
  requested: { memoryLimitBytes?: number; timeoutMs?: number; maxConcurrency?: number } | undefined,
  platformLimits: PlatformLimits,
): { memoryLimitBytes: number; timeoutMs: number; maxConcurrency: number } {
  // Default limits
  const defaults = {
    memoryLimitBytes: 128 * 1024 * 1024, // 128 MB
    timeoutMs: 30_000, // 30 seconds
    maxConcurrency: 10,
  };

  return {
    memoryLimitBytes: Math.min(
      requested?.memoryLimitBytes ?? defaults.memoryLimitBytes,
      platformLimits.maxMemoryBytes ?? defaults.memoryLimitBytes,
    ),
    timeoutMs: Math.min(
      requested?.timeoutMs ?? defaults.timeoutMs,
      platformLimits.maxTimeoutMs ?? defaults.timeoutMs,
    ),
    maxConcurrency: Math.min(
      requested?.maxConcurrency ?? defaults.maxConcurrency,
      platformLimits.maxConcurrency ?? defaults.maxConcurrency,
    ),
  };
}
