/**
 * WASM function executor
 */

import type { CapabilityConfig } from '@func.blue/wasmtime-napi';
import type { Capabilities, EffectiveLimits } from '@func.blue/common';
import type { WasmCache } from './cache.js';
import type { KvStore } from '../storage/kv.js';
import type { Config } from '../config.js';

export interface InvokeRequest {
  deployUri: string;
  wasmCid: string;
  input: string;
  env: Record<string, string>;
  capabilities: Capabilities;
  limits: EffectiveLimits;
}

export interface InvokeResponse {
  output: string;
  stderr: string[];
  metrics: {
    durationMs: number;
    memoryBytes: number;
  };
}

export class Executor {
  constructor(
    private config: Config,
    private cache: WasmCache,
    private kv: KvStore,
  ) {}

  async invoke(request: InvokeRequest): Promise<InvokeResponse> {
    // Get or load the WASM module
    const module = await this.cache.getOrLoad(request.wasmCid);

    // Build capability config
    const capabilityConfig: CapabilityConfig = {
      nondeterministic: request.capabilities.nondeterministic ?? false,
    };

    // HTTP capability
    if (request.capabilities.http?.allowedHosts?.length) {
      capabilityConfig.http = {
        allowedHosts: request.capabilities.http.allowedHosts,
        timeoutMs: Math.min(
          request.limits.timeoutMs ?? 30000,
          this.config.limits.maxTimeoutMs,
        ),
      };
    }

    // KV capability
    if (request.capabilities.kv) {
      capabilityConfig.kvEnabled = true;
    }

    // ATProto capability
    if (request.capabilities.atproto?.operations?.length) {
      capabilityConfig.atprotoEnabled = true;
      capabilityConfig.atprotoOperations = request.capabilities.atproto.operations;
    }

    // Create instance
    const instance = await module.instantiate({
      memoryLimitBytes: request.limits.memoryLimitBytes ?? this.config.limits.maxMemoryBytes,
      timeoutMs: request.limits.timeoutMs ?? this.config.limits.maxTimeoutMs,
      env: request.env,
      capabilities: capabilityConfig,
    });

    try {
      // Invoke with input
      const inputBuffer = Buffer.from(request.input, 'utf-8');
      const result = await instance.invoke(inputBuffer);

      return {
        output: result.output.toString('utf-8'),
        stderr: result.stderr,
        metrics: {
          durationMs: result.metrics.durationMs,
          memoryBytes: result.metrics.memoryBytes,
        },
      };
    } finally {
      // Clean up instance
      instance.cancel();
    }
  }
}
