//! NAPI bindings for wasmtime WASM runtime
//!
//! This crate provides Node.js bindings for the wasmtime WASM runtime,
//! with support for WASI and custom host imports for func.blue.

#![deny(clippy::all)]

mod engine;
mod imports;
mod instance;
mod linker;
mod module;

use napi::bindgen_prelude::*;
use napi_derive::napi;

pub use engine::WasmEngine;
pub use instance::{InstanceConfig, InvokeResult, WasmInstance};
pub use module::{ValidationResult, WasmModule};

/// Initialize the NAPI module
#[napi]
pub fn create_engine() -> Result<WasmEngine> {
    WasmEngine::new()
}

/// Error codes for func.blue WASM execution
#[napi]
pub enum WasmErrorCode {
    /// Invalid WASM module
    InvalidModule,
    /// Module validation failed
    ValidationFailed,
    /// Instantiation failed
    InstantiationFailed,
    /// Execution timed out
    Timeout,
    /// Memory limit exceeded
    MemoryLimitExceeded,
    /// Function panicked
    Panic,
    /// Capability denied
    CapabilityDenied,
    /// HTTP host not allowed
    HttpHostNotAllowed,
    /// Internal error
    InternalError,
}

/// Convert wasmtime errors to NAPI errors
pub(crate) fn to_napi_error<E: std::fmt::Display>(err: E) -> napi::Error {
    napi::Error::from_reason(err.to_string())
}
