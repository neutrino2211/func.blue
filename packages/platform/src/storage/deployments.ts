/**
 * Deployment storage
 */

import type { Capabilities, EffectiveLimits, DeploymentStatus } from '@func.blue/common';

export interface StoredDeployment {
  deployUri: string;
  defUri: string;
  ownerDid: string;
  platformDid: string;
  wasmCid: string;
  status: DeploymentStatus;
  reason?: string;
  capabilities: Capabilities;
  limits: EffectiveLimits;
  deploymentUri?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface DeploymentStats {
  totalInvocations: number;
  successfulInvocations: number;
  failedInvocations: number;
  avgDurationMs: number;
  kvBytesUsed: number;
}

export interface DeploymentStore {
  get(deployUri: string): Promise<StoredDeployment | null>;
  set(deployment: StoredDeployment): Promise<void>;
  delete(deployUri: string): Promise<boolean>;
  list(ownerDid?: string): Promise<StoredDeployment[]>;
  getStats(deployUri: string): Promise<DeploymentStats | null>;
  recordInvocation(deployUri: string, success: boolean, durationMs: number): Promise<void>;
}

/**
 * In-memory deployment store (for development)
 */
export class MemoryDeploymentStore implements DeploymentStore {
  private deployments = new Map<string, StoredDeployment>();
  private stats = new Map<string, DeploymentStats>();

  async get(deployUri: string): Promise<StoredDeployment | null> {
    return this.deployments.get(deployUri) ?? null;
  }

  async set(deployment: StoredDeployment): Promise<void> {
    this.deployments.set(deployment.deployUri, deployment);
  }

  async delete(deployUri: string): Promise<boolean> {
    return this.deployments.delete(deployUri);
  }

  async list(ownerDid?: string): Promise<StoredDeployment[]> {
    const all = Array.from(this.deployments.values());
    if (ownerDid) {
      return all.filter((d) => d.ownerDid === ownerDid);
    }
    return all;
  }

  async getStats(deployUri: string): Promise<DeploymentStats | null> {
    return this.stats.get(deployUri) ?? null;
  }

  async recordInvocation(deployUri: string, success: boolean, durationMs: number): Promise<void> {
    let stats = this.stats.get(deployUri);
    if (!stats) {
      stats = {
        totalInvocations: 0,
        successfulInvocations: 0,
        failedInvocations: 0,
        avgDurationMs: 0,
        kvBytesUsed: 0,
      };
    }

    const newTotal = stats.totalInvocations + 1;
    stats.avgDurationMs = (stats.avgDurationMs * stats.totalInvocations + durationMs) / newTotal;
    stats.totalInvocations = newTotal;
    if (success) {
      stats.successfulInvocations++;
    } else {
      stats.failedInvocations++;
    }

    this.stats.set(deployUri, stats);
  }
}
