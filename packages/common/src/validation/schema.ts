/**
 * Schema validation utilities using Zod
 */

import { z } from 'zod';

// Base schemas
export const didSchema = z.string().regex(/^did:[a-z]+:[a-zA-Z0-9._:%-]+$/);
export const atUriSchema = z.string().regex(/^at:\/\/[^/]+\/[^/]+\/[^/]+$/);
export const cidSchema = z.string().min(1);
export const datetimeSchema = z.string().datetime();

// Capability schemas
export const httpCapabilitySchema = z.object({
  allowedHosts: z.array(z.string()).optional(),
});

export const kvCapabilitySchema = z.object({
  maxBytes: z.number().int().min(0).optional(),
});

export const atprotoCapabilitySchema = z.object({
  operations: z.array(z.enum([
    'resolveHandle',
    'verifySignature',
    'createRecord',
    'getRecord',
    'listRecords',
    'deleteRecord',
  ])).optional(),
});

export const capabilitiesSchema = z.object({
  http: httpCapabilitySchema.optional(),
  kv: kvCapabilitySchema.optional(),
  atproto: atprotoCapabilitySchema.optional(),
  env: z.array(z.string()).optional(),
  nondeterministic: z.boolean().optional(),
});

// Record schemas
export const funcDefSchema = z.object({
  name: z.string().max(256),
  description: z.string().max(10000).optional(),
  wasmCid: cidSchema,
  capabilities: capabilitiesSchema,
  inputSchema: z.unknown().optional(),
  outputSchema: z.unknown().optional(),
  createdAt: datetimeSchema,
});

export const deployConfigSchema = z.object({
  memoryLimitBytes: z.number().int().min(0).optional(),
  timeoutMs: z.number().int().min(0).optional(),
  maxConcurrency: z.number().int().min(1).optional(),
});

export const funcDeploySchema = z.object({
  def: atUriSchema,
  platform: didSchema,
  alias: z.string().max(256).optional(),
  config: deployConfigSchema.optional(),
  createdAt: datetimeSchema,
});

export const eventFilterSchema = z.object({
  collections: z.array(z.string()),
  operations: z.array(z.enum(['create', 'update', 'delete'])).optional(),
  repos: z.array(didSchema).optional(),
});

export const funcSubscriptionSchema = z.object({
  deploy: atUriSchema,
  filter: eventFilterSchema,
  enabled: z.boolean().optional(),
  createdAt: datetimeSchema,
});

export const funcScheduleSchema = z.object({
  deploy: atUriSchema,
  cron: z.string().max(256),
  timezone: z.string().max(64).optional(),
  input: z.unknown().optional(),
  enabled: z.boolean().optional(),
  createdAt: datetimeSchema,
});

export const platformCapabilitiesSchema = z.object({
  http: z.boolean().optional(),
  kv: z.boolean().optional(),
  atproto: z.array(z.string()).optional(),
  nondeterministic: z.boolean().optional(),
  subscriptions: z.boolean().optional(),
  schedules: z.boolean().optional(),
});

export const platformLimitsSchema = z.object({
  maxMemoryBytes: z.number().int().min(0).optional(),
  maxTimeoutMs: z.number().int().min(0).optional(),
  maxWasmBytes: z.number().int().min(0).optional(),
  maxKvBytes: z.number().int().min(0).optional(),
  maxConcurrency: z.number().int().min(1).optional(),
});

export const platformPricingSchema = z.object({
  model: z.enum(['free', 'per-invocation', 'subscription', 'x402']).optional(),
  details: z.string().max(10000).optional(),
});

export const funcPlatformSchema = z.object({
  name: z.string().max(256).optional(),
  description: z.string().max(10000).optional(),
  endpoint: z.string().url(),
  capabilities: platformCapabilitiesSchema,
  limits: platformLimitsSchema,
  pricing: platformPricingSchema.optional(),
  createdAt: datetimeSchema,
});

export const effectiveLimitsSchema = z.object({
  memoryLimitBytes: z.number().int().min(0).optional(),
  timeoutMs: z.number().int().min(0).optional(),
  maxConcurrency: z.number().int().min(1).optional(),
});

export const funcDeploymentSchema = z.object({
  deploy: atUriSchema,
  status: z.enum(['active', 'suspended', 'rejected', 'pending', 'unknown']),
  reason: z.string().max(10000).optional(),
  wasmCid: cidSchema.optional(),
  effectiveCapabilities: z.unknown().optional(),
  effectiveLimits: effectiveLimitsSchema.optional(),
  createdAt: datetimeSchema,
  updatedAt: datetimeSchema.optional(),
});

// XRPC schemas
export const invokeInputSchema = z.object({
  deploy: atUriSchema,
  input: z.unknown().optional(),
});

export const invocationMetricsSchema = z.object({
  durationMs: z.number().int(),
  memoryBytes: z.number().int().optional(),
});

export const invokeOutputSchema = z.object({
  output: z.unknown(),
  metrics: invocationMetricsSchema,
});

export const setSecretInputSchema = z.object({
  deploy: atUriSchema,
  key: z.string().max(256),
  value: z.string().max(65536),
});

export const deleteSecretInputSchema = z.object({
  deploy: atUriSchema,
  key: z.string().max(256),
});

// Validation functions
export function validateFuncDef(data: unknown) {
  return funcDefSchema.safeParse(data);
}

export function validateFuncDeploy(data: unknown) {
  return funcDeploySchema.safeParse(data);
}

export function validateFuncSubscription(data: unknown) {
  return funcSubscriptionSchema.safeParse(data);
}

export function validateFuncSchedule(data: unknown) {
  return funcScheduleSchema.safeParse(data);
}

export function validateFuncPlatform(data: unknown) {
  return funcPlatformSchema.safeParse(data);
}

export function validateFuncDeployment(data: unknown) {
  return funcDeploymentSchema.safeParse(data);
}

export function validateInvokeInput(data: unknown) {
  return invokeInputSchema.safeParse(data);
}

export function validateSetSecretInput(data: unknown) {
  return setSecretInputSchema.safeParse(data);
}
