/**
 * Error codes and error handling for func.blue
 */

export enum ErrorCode {
  // Deployment errors
  DeploymentNotFound = 'DeploymentNotFound',
  DeploymentSuspended = 'DeploymentSuspended',
  DeploymentRejected = 'DeploymentRejected',

  // Execution errors
  ExecutionTimeout = 'ExecutionTimeout',
  MemoryLimitExceeded = 'MemoryLimitExceeded',
  FunctionPanic = 'FunctionPanic',
  InvalidInput = 'InvalidInput',
  InvalidOutput = 'InvalidOutput',

  // Capability errors
  CapabilityDenied = 'CapabilityDenied',
  HttpHostNotAllowed = 'HttpHostNotAllowed',
  KvLimitExceeded = 'KvLimitExceeded',
  AtprotoOperationNotAllowed = 'AtprotoOperationNotAllowed',
  EnvKeyNotAllowed = 'EnvKeyNotAllowed',
  NondeterministicNotAllowed = 'NondeterministicNotAllowed',

  // Secret errors
  SecretNotFound = 'SecretNotFound',
  SecretLimitExceeded = 'SecretLimitExceeded',
  InvalidKey = 'InvalidKey',

  // Rate limiting
  RateLimitExceeded = 'RateLimitExceeded',
  ConcurrencyLimitExceeded = 'ConcurrencyLimitExceeded',

  // Authorization
  Unauthorized = 'Unauthorized',
  InvalidSignature = 'InvalidSignature',

  // WASM errors
  InvalidWasm = 'InvalidWasm',
  WasmNotFound = 'WasmNotFound',
  WasmTooLarge = 'WasmTooLarge',

  // Internal errors
  InternalError = 'InternalError',
}

export class FuncError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'FuncError';
  }

  toJSON(): Record<string, unknown> {
    return {
      error: this.code,
      message: this.message,
      ...(this.details && { details: this.details }),
    };
  }

  static isDeploymentNotFound(error: unknown): error is FuncError {
    return error instanceof FuncError && error.code === ErrorCode.DeploymentNotFound;
  }

  static isExecutionError(error: unknown): error is FuncError {
    return (
      error instanceof FuncError &&
      [ErrorCode.ExecutionTimeout, ErrorCode.MemoryLimitExceeded, ErrorCode.FunctionPanic].includes(
        error.code,
      )
    );
  }

  static isCapabilityError(error: unknown): error is FuncError {
    return (
      error instanceof FuncError &&
      [
        ErrorCode.CapabilityDenied,
        ErrorCode.HttpHostNotAllowed,
        ErrorCode.KvLimitExceeded,
        ErrorCode.AtprotoOperationNotAllowed,
        ErrorCode.EnvKeyNotAllowed,
        ErrorCode.NondeterministicNotAllowed,
      ].includes(error.code)
    );
  }
}

export function createError(code: ErrorCode, message: string, details?: Record<string, unknown>): FuncError {
  return new FuncError(code, message, details);
}
