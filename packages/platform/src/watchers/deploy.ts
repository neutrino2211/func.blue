/**
 * Deploy record watcher
 *
 * Watches the network for blue.func.deploy records targeting this platform
 * and processes them (validates capabilities, fetches WASM, creates deployment record).
 */

import { AtpAgent } from '@atproto/api';
import { matchCapabilities, computeEffectiveLimits } from '@func.blue/common';
import type { FuncDef, FuncDeploy } from '@func.blue/common';
import type { Config } from '../config.js';
import type { DeploymentStore, StoredDeployment } from '../storage/deployments.js';
import type { WasmCache, BlobFetcher } from '../runtime/cache.js';

export interface DeployWatcherOptions {
  config: Config;
  deployments: DeploymentStore;
  cache: WasmCache;
  blobFetcher: BlobFetcher;
  atpAgent?: AtpAgent;
}

export class DeployWatcher {
  private running = false;
  private pollInterval: ReturnType<typeof setInterval> | null = null;

  constructor(private options: DeployWatcherOptions) {}

  start(): void {
    if (this.running) return;
    this.running = true;

    // Poll for new deployments every 30 seconds
    // In production, this would use a firehose subscription
    this.pollInterval = setInterval(() => {
      this.poll().catch((err) => {
        console.error('Deploy watcher poll error:', err);
      });
    }, 30_000);

    console.log('Deploy watcher started');
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;

    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }

    console.log('Deploy watcher stopped');
  }

  private async poll(): Promise<void> {
    // In a real implementation, this would:
    // 1. Subscribe to the firehose for blue.func.deploy records
    // 2. Filter for records targeting this platform
    // 3. Process each matching record
    console.log('Polling for new deployments...');
  }

  /**
   * Process a deploy record
   */
  async processDeployRecord(
    deployUri: string,
    deploy: FuncDeploy,
    ownerDid: string,
  ): Promise<StoredDeployment> {
    const { config, deployments, cache, blobFetcher, atpAgent } = this.options;

    // Verify the deploy targets this platform
    if (deploy.platform !== config.platform.did) {
      throw new Error('Deploy targets different platform');
    }

    // Fetch the function definition
    if (!atpAgent) {
      throw new Error('ATProto agent not configured');
    }

    const defUri = deploy.def;
    const [, defDid, , defRkey] = defUri.replace('at://', '').split('/');
    if (!defDid || !defRkey) {
      throw new Error('Invalid def URI');
    }

    const defResponse = await atpAgent.api.com.atproto.repo.getRecord({
      repo: defDid,
      collection: 'blue.func.def',
      rkey: defRkey,
    });

    const funcDef = defResponse.data.value as FuncDef;

    // Match capabilities
    const matchResult = matchCapabilities(
      funcDef.capabilities,
      {
        http: config.capabilities.http,
        kv: config.capabilities.kv,
        atproto: config.capabilities.atproto,
        nondeterministic: config.capabilities.nondeterministic,
        subscriptions: config.capabilities.subscriptions,
        schedules: config.capabilities.schedules,
      },
      config.limits,
    );

    if (!matchResult.compatible) {
      const deployment: StoredDeployment = {
        deployUri,
        defUri: deploy.def,
        ownerDid,
        platformDid: config.platform.did,
        wasmCid: funcDef.wasmCid,
        status: 'rejected',
        reason: `Missing capabilities: ${matchResult.missingCapabilities.join(', ')}`,
        capabilities: funcDef.capabilities,
        limits: computeEffectiveLimits(deploy.config, config.limits),
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      await deployments.set(deployment);
      return deployment;
    }

    // Fetch and cache the WASM blob
    try {
      await cache.preload(funcDef.wasmCid);
    } catch (err) {
      const deployment: StoredDeployment = {
        deployUri,
        defUri: deploy.def,
        ownerDid,
        platformDid: config.platform.did,
        wasmCid: funcDef.wasmCid,
        status: 'rejected',
        reason: `Failed to load WASM: ${err instanceof Error ? err.message : 'Unknown error'}`,
        capabilities: funcDef.capabilities,
        limits: computeEffectiveLimits(deploy.config, config.limits),
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      await deployments.set(deployment);
      return deployment;
    }

    // Create active deployment
    const deployment: StoredDeployment = {
      deployUri,
      defUri: deploy.def,
      ownerDid,
      platformDid: config.platform.did,
      wasmCid: funcDef.wasmCid,
      status: 'active',
      capabilities: funcDef.capabilities,
      limits: computeEffectiveLimits(deploy.config, config.limits),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await deployments.set(deployment);

    // Log warnings if any
    if (matchResult.warnings.length > 0) {
      console.warn('Deployment warnings:', matchResult.warnings);
    }

    console.log(`Deployment activated: ${deployUri}`);
    return deployment;
  }
}
