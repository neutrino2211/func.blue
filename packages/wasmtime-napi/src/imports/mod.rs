//! Host imports for func.blue WASM runtime

pub mod atproto;
pub mod env;
pub mod http;
pub mod kv;
pub mod wasi;

use std::collections::HashMap;
use wasmtime::StoreLimits;

use crate::instance::InstanceConfig;

/// Host state stored in the WASM store
pub struct HostState {
    /// Configuration
    pub config: InstanceConfig,
    /// Store limits
    pub limits: StoreLimits,
    /// Environment variables
    pub env_vars: HashMap<String, String>,
    /// Stdin buffer
    pub stdin_buffer: Vec<u8>,
    /// Stdin read position
    pub stdin_pos: usize,
    /// Stdout buffer
    pub stdout_buffer: Vec<u8>,
    /// Stderr lines
    pub stderr_lines: Vec<String>,
    /// Current stderr line
    pub stderr_current: String,
    /// Peak memory usage
    pub peak_memory_bytes: usize,
    /// HTTP responses storage
    pub http_responses: HashMap<u32, HttpResponse>,
    /// Next HTTP response ID
    pub next_http_response_id: u32,
    /// KV storage (in-memory for single invocation)
    pub kv_store: HashMap<String, Vec<u8>>,
    /// ATProto operation results
    pub atproto_results: HashMap<u32, String>,
    /// Next ATProto result ID
    pub next_atproto_result_id: u32,
}

/// HTTP response stored in host state
pub struct HttpResponse {
    pub status: u16,
    pub headers: HashMap<String, String>,
    pub body: Vec<u8>,
}

impl HostState {
    pub fn new(config: InstanceConfig, limits: StoreLimits) -> Self {
        let env_vars = config.env.clone();
        Self {
            config,
            limits,
            env_vars,
            stdin_buffer: Vec::new(),
            stdin_pos: 0,
            stdout_buffer: Vec::new(),
            stderr_lines: Vec::new(),
            stderr_current: String::new(),
            peak_memory_bytes: 0,
            http_responses: HashMap::new(),
            next_http_response_id: 0,
            kv_store: HashMap::new(),
            atproto_results: HashMap::new(),
            next_atproto_result_id: 0,
        }
    }

    /// Check if a host is allowed for HTTP requests
    pub fn is_http_host_allowed(&self, host: &str) -> bool {
        if let Some(http_config) = &self.config.capabilities.http {
            let normalized_host = host.to_lowercase();
            for pattern in &http_config.allowed_hosts {
                let normalized_pattern = pattern.to_lowercase();
                if normalized_host == normalized_pattern {
                    return true;
                }
                if normalized_pattern.starts_with("*.") {
                    let base_domain = &normalized_pattern[2..];
                    if normalized_host == base_domain
                        || normalized_host.ends_with(&format!(".{}", base_domain))
                    {
                        return true;
                    }
                }
            }
        }
        false
    }

    /// Check if nondeterministic operations are allowed
    pub fn is_nondeterministic_allowed(&self) -> bool {
        self.config.capabilities.nondeterministic.unwrap_or(false)
    }

    /// Check if an ATProto operation is allowed
    pub fn is_atproto_operation_allowed(&self, operation: &str) -> bool {
        if let Some(ops) = &self.config.capabilities.atproto_operations {
            ops.iter().any(|op| op == operation)
        } else {
            false
        }
    }
}
