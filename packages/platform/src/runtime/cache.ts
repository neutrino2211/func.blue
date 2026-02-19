/**
 * WASM module cache
 */

import { LRUCache } from 'lru-cache';
import type { WasmEngine, WasmModule } from '@func.blue/wasmtime-napi';
import type { Config } from '../config.js';

export interface BlobFetcher {
  fetch(cid: string): Promise<Buffer>;
}

export class WasmCache {
  private cache: LRUCache<string, WasmModule>;

  constructor(
    private config: Config,
    private engine: WasmEngine,
    private fetcher: BlobFetcher,
  ) {
    this.cache = new LRUCache({
      max: config.cache.maxModules,
      maxSize: config.cache.maxSizeBytes,
      sizeCalculation: () => {
        // Approximate size - in reality we'd track actual compiled size
        return 1024 * 1024; // 1MB estimate per module
      },
      dispose: (_value, _key) => {
        // Module cleanup if needed
      },
    });
  }

  async getOrLoad(cid: string): Promise<WasmModule> {
    // Check cache first
    const cached = this.cache.get(cid);
    if (cached) {
      return cached;
    }

    // Fetch the WASM blob
    const wasmBytes = await this.fetcher.fetch(cid);

    // Check size limit
    if (wasmBytes.length > this.config.limits.maxWasmBytes) {
      throw new Error(
        `WASM blob too large: ${wasmBytes.length} bytes (max ${this.config.limits.maxWasmBytes})`
      );
    }

    // Load and validate the module
    const module = this.engine.loadModule(wasmBytes);
    const validation = module.validate();

    if (!validation.valid) {
      throw new Error(`Invalid WASM module: ${validation.error}`);
    }

    // Check for required exports
    if (!module.hasExport('_start')) {
      throw new Error('WASM module missing _start export');
    }

    // Cache the module
    this.cache.set(cid, module);

    return module;
  }

  async preload(cid: string): Promise<void> {
    await this.getOrLoad(cid);
  }

  invalidate(cid: string): void {
    this.cache.delete(cid);
  }

  clear(): void {
    this.cache.clear();
  }

  stats(): { size: number; maxSize: number; hits: number; misses: number } {
    return {
      size: this.cache.size,
      maxSize: this.config.cache.maxModules,
      hits: 0, // LRUCache doesn't track hits/misses by default
      misses: 0,
    };
  }
}
