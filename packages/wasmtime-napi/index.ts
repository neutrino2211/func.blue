/**
 * TypeScript wrapper for wasmtime-napi bindings
 */

// eslint-disable-next-line @typescript-eslint/no-require-imports
const native = require('./wasmtime.node');

export interface EngineConfig {
  parallelCompilation?: boolean;
  wasmSimd?: boolean;
  wasmBulkMemory?: boolean;
  wasmMultiValue?: boolean;
  wasmReferenceTypes?: boolean;
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
  imports: ModuleImport[];
  exports: ModuleExport[];
}

export interface ModuleImport {
  module: string;
  name: string;
  kind: string;
}

export interface ModuleExport {
  name: string;
  kind: string;
}

export interface HttpCapabilityConfig {
  allowedHosts: string[];
  timeoutMs: number;
}

export interface CapabilityConfig {
  http?: HttpCapabilityConfig;
  kvEnabled?: boolean;
  atprotoEnabled?: boolean;
  atprotoOperations?: string[];
  nondeterministic?: boolean;
}

export interface InstanceConfig {
  memoryLimitBytes: number;
  timeoutMs: number;
  env: Record<string, string>;
  capabilities: CapabilityConfig;
}

export interface InvokeMetrics {
  durationMs: number;
  memoryBytes: number;
}

export interface InvokeResult {
  output: Buffer;
  stderr: string[];
  metrics: InvokeMetrics;
}

export enum WasmErrorCode {
  InvalidModule = 'InvalidModule',
  ValidationFailed = 'ValidationFailed',
  InstantiationFailed = 'InstantiationFailed',
  Timeout = 'Timeout',
  MemoryLimitExceeded = 'MemoryLimitExceeded',
  Panic = 'Panic',
  CapabilityDenied = 'CapabilityDenied',
  HttpHostNotAllowed = 'HttpHostNotAllowed',
  InternalError = 'InternalError',
}

export interface WasmModule {
  validate(): ValidationResult;
  hasExport(name: string): boolean;
  instantiate(config: InstanceConfig): Promise<WasmInstance>;
}

export interface WasmInstance {
  invoke(input: Buffer): Promise<InvokeResult>;
  cancel(): void;
}

export interface WasmEngine {
  loadModule(wasmBytes: Buffer): WasmModule;
  precompile(wasmBytes: Buffer): Buffer;
  loadPrecompiled(precompiled: Buffer): WasmModule;
}

/**
 * Create a new WASM engine with default configuration
 */
export function createEngine(config?: EngineConfig): WasmEngine {
  if (config) {
    return native.WasmEngine.withConfig({
      parallel_compilation: config.parallelCompilation,
      wasm_simd: config.wasmSimd,
      wasm_bulk_memory: config.wasmBulkMemory,
      wasm_multi_value: config.wasmMultiValue,
      wasm_reference_types: config.wasmReferenceTypes,
    });
  }
  return new native.WasmEngine();
}

export default {
  createEngine,
  WasmErrorCode,
};
