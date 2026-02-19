//! WASM module loading and validation

use napi::bindgen_prelude::*;
use napi_derive::napi;
use std::sync::Arc;
use wasmtime::{Engine, Module};

use crate::instance::{InstanceConfig, WasmInstance};
use crate::to_napi_error;

/// Result of module validation
#[napi(object)]
#[derive(Clone)]
pub struct ValidationResult {
    /// Whether the module is valid
    pub valid: bool,
    /// Validation error message, if any
    pub error: Option<String>,
    /// List of imports required by the module
    pub imports: Vec<ModuleImport>,
    /// List of exports provided by the module
    pub exports: Vec<ModuleExport>,
}

/// A module import
#[napi(object)]
#[derive(Clone)]
pub struct ModuleImport {
    /// Module name
    pub module: String,
    /// Import name
    pub name: String,
    /// Import type (function, memory, table, global)
    pub kind: String,
}

/// A module export
#[napi(object)]
#[derive(Clone)]
pub struct ModuleExport {
    /// Export name
    pub name: String,
    /// Export type (function, memory, table, global)
    pub kind: String,
}

/// WASM module wrapper
#[napi]
pub struct WasmModule {
    pub(crate) engine: Arc<Engine>,
    pub(crate) module: Arc<Module>,
}

#[napi]
impl WasmModule {
    /// Create a new module from WASM bytes
    pub(crate) fn new(engine: Arc<Engine>, wasm_bytes: &[u8]) -> Result<Self> {
        let module = Module::new(&engine, wasm_bytes).map_err(to_napi_error)?;

        Ok(Self {
            engine,
            module: Arc::new(module),
        })
    }

    /// Create a module from precompiled bytes
    pub(crate) unsafe fn from_precompiled(engine: Arc<Engine>, precompiled: &[u8]) -> Result<Self> {
        let module = Module::deserialize(&engine, precompiled).map_err(to_napi_error)?;

        Ok(Self {
            engine,
            module: Arc::new(module),
        })
    }

    /// Validate the module and return information about its imports/exports
    #[napi]
    pub fn validate(&self) -> ValidationResult {
        let imports: Vec<ModuleImport> = self
            .module
            .imports()
            .map(|import| ModuleImport {
                module: import.module().to_string(),
                name: import.name().to_string(),
                kind: extern_type_to_string(import.ty()),
            })
            .collect();

        let exports: Vec<ModuleExport> = self
            .module
            .exports()
            .map(|export| ModuleExport {
                name: export.name().to_string(),
                kind: extern_type_to_string(export.ty()),
            })
            .collect();

        ValidationResult {
            valid: true,
            error: None,
            imports,
            exports,
        }
    }

    /// Check if the module has a specific export
    #[napi]
    pub fn has_export(&self, name: String) -> bool {
        self.module.get_export(&name).is_some()
    }

    /// Instantiate the module with the given configuration
    #[napi]
    pub async fn instantiate(&self, config: InstanceConfig) -> Result<WasmInstance> {
        WasmInstance::new(self.engine.clone(), self.module.clone(), config).await
    }
}

fn extern_type_to_string(ty: wasmtime::ExternType) -> String {
    match ty {
        wasmtime::ExternType::Func(_) => "function".to_string(),
        wasmtime::ExternType::Global(_) => "global".to_string(),
        wasmtime::ExternType::Table(_) => "table".to_string(),
        wasmtime::ExternType::Memory(_) => "memory".to_string(),
    }
}
