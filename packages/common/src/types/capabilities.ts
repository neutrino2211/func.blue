/**
 * Capability types for runtime configuration
 */

export interface CapabilityConfig {
  http?: HttpCapabilityConfig;
  kv?: KvCapabilityConfig;
  atproto?: AtprotoCapabilityConfig;
  env?: EnvCapabilityConfig;
  nondeterministic?: boolean;
}

export interface HttpCapabilityConfig {
  allowedHosts: string[];
  timeoutMs: number;
}

export interface KvCapabilityConfig {
  store: KvStore;
  maxBytes: number;
}

export interface KvStore {
  get(key: string): Promise<Uint8Array | null>;
  set(key: string, value: Uint8Array, ttlMs?: number): Promise<void>;
  delete(key: string): Promise<boolean>;
  list(prefix: string): Promise<string[]>;
}

export interface AtprotoCapabilityConfig {
  client: AtprotoClient;
  allowedOperations: Set<string>;
}

export interface AtprotoClient {
  resolveHandle(handle: string): Promise<string>;
  verifySignature(did: string, data: Uint8Array, signature: Uint8Array): Promise<boolean>;
  createRecord(collection: string, record: unknown): Promise<string>;
  getRecord(uri: string): Promise<unknown>;
  listRecords(collection: string, options?: ListRecordsOptions): Promise<unknown[]>;
  deleteRecord(uri: string): Promise<void>;
}

export interface ListRecordsOptions {
  limit?: number;
  cursor?: string;
  reverse?: boolean;
}

export interface EnvCapabilityConfig {
  variables: Map<string, string>;
  allowedKeys: Set<string>;
}

export interface InstanceConfig {
  memoryLimitBytes: number;
  timeoutMs: number;
  env: Record<string, string>;
  capabilities: CapabilityConfig;
}

export interface InvokeResult {
  output: Uint8Array;
  stderr: string[];
  metrics: InvokeMetrics;
}

export interface InvokeMetrics {
  durationMs: number;
  memoryBytes: number;
}
