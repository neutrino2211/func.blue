//! WASM engine management

use napi::bindgen_prelude::*;
use napi_derive::napi;
use std::sync::Arc;
use wasmtime::{Config, Engine};

use crate::module::WasmModule;
use crate::to_napi_error;

/// Configuration for the WASM engine
#[napi(object)]
#[derive(Default, Clone)]
pub struct EngineConfig {
    /// Enable parallel compilation
    pub parallel_compilation: Option<bool>,
    /// Enable WASM SIMD instructions
    pub wasm_simd: Option<bool>,
    /// Enable WASM bulk memory operations
    pub wasm_bulk_memory: Option<bool>,
    /// Enable WASM multi-value returns
    pub wasm_multi_value: Option<bool>,
    /// Enable WASM reference types
    pub wasm_reference_types: Option<bool>,
}

/// WASM engine wrapper
#[napi]
pub struct WasmEngine {
    pub(crate) engine: Arc<Engine>,
}

#[napi]
impl WasmEngine {
    /// Create a new WASM engine with default configuration
    #[napi(constructor)]
    pub fn new() -> Result<Self> {
        Self::with_config(EngineConfig::default())
    }

    /// Create a new WASM engine with custom configuration
    #[napi(factory)]
    pub fn with_config(config: EngineConfig) -> Result<Self> {
        let mut wasmtime_config = Config::new();

        // Enable async support for async host functions
        wasmtime_config.async_support(true);

        // Configure compilation settings
        if let Some(parallel) = config.parallel_compilation {
            wasmtime_config.parallel_compilation(parallel);
        }

        // Configure WASM features
        if let Some(simd) = config.wasm_simd {
            wasmtime_config.wasm_simd(simd);
        }
        if let Some(bulk_memory) = config.wasm_bulk_memory {
            wasmtime_config.wasm_bulk_memory(bulk_memory);
        }
        if let Some(multi_value) = config.wasm_multi_value {
            wasmtime_config.wasm_multi_value(multi_value);
        }
        if let Some(reference_types) = config.wasm_reference_types {
            wasmtime_config.wasm_reference_types(reference_types);
        }

        // Enable epoch-based interruption for timeouts
        wasmtime_config.epoch_interruption(true);

        let engine = Engine::new(&wasmtime_config).map_err(to_napi_error)?;

        Ok(Self {
            engine: Arc::new(engine),
        })
    }

    /// Load a WASM module from bytes
    #[napi]
    pub fn load_module(&self, wasm_bytes: Buffer) -> Result<WasmModule> {
        WasmModule::new(self.engine.clone(), wasm_bytes.as_ref())
    }

    /// Precompile a WASM module for faster instantiation
    #[napi]
    pub fn precompile(&self, wasm_bytes: Buffer) -> Result<Buffer> {
        let serialized = self
            .engine
            .precompile_module(wasm_bytes.as_ref())
            .map_err(to_napi_error)?;

        Ok(Buffer::from(serialized))
    }

    /// Load a precompiled module
    #[napi]
    pub unsafe fn load_precompiled(&self, precompiled: Buffer) -> Result<WasmModule> {
        WasmModule::from_precompiled(self.engine.clone(), precompiled.as_ref())
    }
}
