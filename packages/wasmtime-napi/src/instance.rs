//! WASM instance creation and invocation

use napi::bindgen_prelude::*;
use napi_derive::napi;
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Instant;
use tokio::sync::Mutex;
use wasmtime::{Engine, Linker, Module, Store, StoreLimits, StoreLimitsBuilder};

use crate::imports::HostState;
use crate::linker::create_linker;
use crate::to_napi_error;

/// Configuration for creating a WASM instance
#[napi(object)]
#[derive(Clone)]
pub struct InstanceConfig {
    /// Memory limit in bytes
    pub memory_limit_bytes: i64,
    /// Execution timeout in milliseconds
    pub timeout_ms: i64,
    /// Environment variables
    pub env: HashMap<String, String>,
    /// Capability configuration
    pub capabilities: CapabilityConfig,
}

/// Capability configuration
#[napi(object)]
#[derive(Clone, Default)]
pub struct CapabilityConfig {
    /// HTTP capability config
    pub http: Option<HttpCapabilityConfig>,
    /// KV capability is enabled
    pub kv_enabled: Option<bool>,
    /// ATProto capability is enabled
    pub atproto_enabled: Option<bool>,
    /// Allowed ATProto operations
    pub atproto_operations: Option<Vec<String>>,
    /// Allow nondeterministic operations (clock, random)
    pub nondeterministic: Option<bool>,
}

/// HTTP capability configuration
#[napi(object)]
#[derive(Clone)]
pub struct HttpCapabilityConfig {
    /// Allowed hostnames
    pub allowed_hosts: Vec<String>,
    /// Request timeout in milliseconds
    pub timeout_ms: i64,
}

/// Result of function invocation
#[napi(object)]
#[derive(Clone)]
pub struct InvokeResult {
    /// Output data
    pub output: Buffer,
    /// Stderr output lines
    pub stderr: Vec<String>,
    /// Execution metrics
    pub metrics: InvokeMetrics,
}

/// Invocation metrics
#[napi(object)]
#[derive(Clone)]
pub struct InvokeMetrics {
    /// Execution duration in milliseconds
    pub duration_ms: i64,
    /// Peak memory usage in bytes
    pub memory_bytes: i64,
}

/// WASM instance wrapper
#[napi]
pub struct WasmInstance {
    engine: Arc<Engine>,
    store: Arc<Mutex<Store<HostState>>>,
    instance: Arc<wasmtime::Instance>,
    cancelled: Arc<AtomicBool>,
}

impl WasmInstance {
    pub(crate) async fn new(
        engine: Arc<Engine>,
        module: Arc<Module>,
        config: InstanceConfig,
    ) -> Result<Self> {
        // Build store limits
        let limits = StoreLimitsBuilder::new()
            .memory_size(config.memory_limit_bytes as usize)
            .build();

        // Create host state
        let host_state = HostState::new(config.clone(), limits);

        // Create store
        let mut store = Store::new(&engine, host_state);
        store.limiter(|state| &mut state.limits);

        // Set up epoch-based deadline for timeout
        let timeout_epochs = (config.timeout_ms / 10).max(1) as u64;
        store.set_epoch_deadline(timeout_epochs);

        // Create linker with host imports
        let linker = create_linker(&engine, &config)?;

        // Instantiate the module
        let instance = linker
            .instantiate_async(&mut store, &module)
            .await
            .map_err(to_napi_error)?;

        Ok(Self {
            engine,
            store: Arc::new(Mutex::new(store)),
            instance: Arc::new(instance),
            cancelled: Arc::new(AtomicBool::new(false)),
        })
    }
}

#[napi]
impl WasmInstance {
    /// Invoke the function with the given input
    #[napi]
    pub async fn invoke(&self, input: Buffer) -> Result<InvokeResult> {
        if self.cancelled.load(Ordering::SeqCst) {
            return Err(napi::Error::from_reason("Instance has been cancelled"));
        }

        let start = Instant::now();
        let mut store = self.store.lock().await;

        // Write input to stdin
        store.data_mut().stdin_buffer = input.to_vec();
        store.data_mut().stdin_pos = 0;

        // Get the _start function (WASI entry point)
        let start_func = self
            .instance
            .get_typed_func::<(), ()>(&mut *store, "_start")
            .map_err(to_napi_error)?;

        // Start epoch incrementer for timeout
        let engine = self.engine.clone();
        let cancelled = self.cancelled.clone();
        let timeout_handle = tokio::spawn(async move {
            let mut interval = tokio::time::interval(tokio::time::Duration::from_millis(10));
            loop {
                interval.tick().await;
                if cancelled.load(Ordering::SeqCst) {
                    break;
                }
                engine.increment_epoch();
            }
        });

        // Call the function
        let result = start_func.call_async(&mut *store, ()).await;

        // Stop the epoch incrementer
        self.cancelled.store(true, Ordering::SeqCst);
        timeout_handle.abort();

        // Handle the result
        match result {
            Ok(()) => {}
            Err(e) => {
                // Check if it was a timeout
                if e.to_string().contains("epoch") {
                    return Err(napi::Error::from_reason("Execution timeout"));
                }
                return Err(to_napi_error(e));
            }
        }

        let duration_ms = start.elapsed().as_millis() as i64;
        let memory_bytes = store.data().peak_memory_bytes as i64;

        Ok(InvokeResult {
            output: Buffer::from(store.data().stdout_buffer.clone()),
            stderr: store.data().stderr_lines.clone(),
            metrics: InvokeMetrics {
                duration_ms,
                memory_bytes,
            },
        })
    }

    /// Cancel the running invocation
    #[napi]
    pub fn cancel(&self) {
        self.cancelled.store(true, Ordering::SeqCst);
    }
}
