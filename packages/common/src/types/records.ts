/**
 * Record type interfaces derived from lexicons
 */

export interface Capabilities {
  http?: HttpCapability;
  kv?: KvCapability;
  atproto?: AtprotoCapability;
  env?: string[];
  nondeterministic?: boolean;
}

export interface HttpCapability {
  allowedHosts?: string[];
}

export interface KvCapability {
  maxBytes?: number;
}

export interface AtprotoCapability {
  operations?: AtprotoOperation[];
}

export type AtprotoOperation =
  | 'resolveHandle'
  | 'verifySignature'
  | 'createRecord'
  | 'getRecord'
  | 'listRecords'
  | 'deleteRecord';

export interface FuncDef {
  name: string;
  description?: string;
  wasmCid: string;
  capabilities: Capabilities;
  inputSchema?: unknown;
  outputSchema?: unknown;
  createdAt: string;
}

export interface DeployConfig {
  memoryLimitBytes?: number;
  timeoutMs?: number;
  maxConcurrency?: number;
}

export interface FuncDeploy {
  def: string; // AT URI
  platform: string; // DID
  alias?: string;
  config?: DeployConfig;
  createdAt: string;
}

export interface EventFilter {
  collections: string[];
  operations?: Array<'create' | 'update' | 'delete'>;
  repos?: string[];
}

export interface FuncSubscription {
  deploy: string; // AT URI
  filter: EventFilter;
  enabled?: boolean;
  createdAt: string;
}

export interface FuncSchedule {
  deploy: string; // AT URI
  cron: string;
  timezone?: string;
  input?: unknown;
  enabled?: boolean;
  createdAt: string;
}

export interface PlatformCapabilities {
  http?: boolean;
  kv?: boolean;
  atproto?: string[];
  nondeterministic?: boolean;
  subscriptions?: boolean;
  schedules?: boolean;
}

export interface PlatformLimits {
  maxMemoryBytes?: number;
  maxTimeoutMs?: number;
  maxWasmBytes?: number;
  maxKvBytes?: number;
  maxConcurrency?: number;
}

export interface PlatformPricing {
  model?: 'free' | 'per-invocation' | 'subscription' | 'x402';
  details?: string;
}

export interface FuncPlatform {
  name?: string;
  description?: string;
  endpoint: string;
  capabilities: PlatformCapabilities;
  limits: PlatformLimits;
  pricing?: PlatformPricing;
  createdAt: string;
}

export interface EffectiveLimits {
  memoryLimitBytes?: number;
  timeoutMs?: number;
  maxConcurrency?: number;
}

export type DeploymentStatus = 'active' | 'suspended' | 'rejected' | 'pending' | 'unknown';

export interface FuncDeployment {
  deploy: string; // AT URI
  status: DeploymentStatus;
  reason?: string;
  wasmCid?: string;
  effectiveCapabilities?: unknown;
  effectiveLimits?: EffectiveLimits;
  createdAt: string;
  updatedAt?: string;
}
