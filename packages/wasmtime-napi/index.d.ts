/**
 * Type definitions for wasmtime-napi bindings
 */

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
  /**
   * Validate the module and return information about its imports/exports
   */
  validate(): ValidationResult;

  /**
   * Check if the module has a specific export
   */
  hasExport(name: string): boolean;

  /**
   * Instantiate the module with the given configuration
   */
  instantiate(config: InstanceConfig): Promise<WasmInstance>;
}

export interface WasmInstance {
  /**
   * Invoke the function with the given input
   */
  invoke(input: Buffer): Promise<InvokeResult>;

  /**
   * Cancel the running invocation
   */
  cancel(): void;
}

export interface WasmEngine {
  /**
   * Load a WASM module from bytes
   */
  loadModule(wasmBytes: Buffer): WasmModule;

  /**
   * Precompile a WASM module for faster instantiation
   */
  precompile(wasmBytes: Buffer): Buffer;

  /**
   * Load a precompiled module (unsafe - must be from same engine version)
   */
  loadPrecompiled(precompiled: Buffer): WasmModule;
}

/**
 * Create a new WASM engine with optional configuration
 */
export function createEngine(config?: EngineConfig): WasmEngine;

declare const _default: {
  createEngine: typeof createEngine;
  WasmErrorCode: typeof WasmErrorCode;
};

export default _default;
