/**
 * XRPC request/response types for func.blue methods
 */

import type { EffectiveLimits } from './records.js';

// blue.func.invoke

export interface InvokeInput {
  deploy: string; // AT URI
  input?: unknown;
}

export interface InvocationMetrics {
  durationMs: number;
  memoryBytes?: number;
}

export interface InvokeOutput {
  output: unknown;
  metrics: InvocationMetrics;
}

// blue.func.getPlatformStatus

export interface GetPlatformStatusParams {
  deploy: string; // AT URI
}

export interface DeploymentStats {
  totalInvocations?: number;
  successfulInvocations?: number;
  failedInvocations?: number;
  avgDurationMs?: number;
  kvBytesUsed?: number;
}

export interface GetPlatformStatusOutput {
  status: 'active' | 'suspended' | 'rejected' | 'pending' | 'unknown';
  deployment?: string; // AT URI
  reason?: string;
  effectiveLimits?: EffectiveLimits;
  stats?: DeploymentStats;
}

// blue.func.setSecret

export interface SetSecretInput {
  deploy: string; // AT URI
  key: string;
  value: string;
}

export interface SetSecretOutput {
  success?: boolean;
}

// blue.func.deleteSecret

export interface DeleteSecretInput {
  deploy: string; // AT URI
  key: string;
}

export interface DeleteSecretOutput {
  success?: boolean;
}
