//! Linker setup for host imports

use napi::Result;
use std::sync::Arc;
use wasmtime::{Engine, Linker};

use crate::imports::HostState;
use crate::instance::InstanceConfig;
use crate::to_napi_error;

/// Create a linker with all host imports configured
pub fn create_linker(engine: &Arc<Engine>, config: &InstanceConfig) -> Result<Linker<HostState>> {
    let mut linker = Linker::new(engine);

    // Allow shadowing for WASI imports
    linker.allow_shadowing(true);

    // Add WASI imports
    add_wasi_imports(&mut linker)?;

    // Add func.blue imports based on capabilities
    add_env_imports(&mut linker)?;

    if config.capabilities.http.is_some() {
        add_http_imports(&mut linker)?;
    }

    if config.capabilities.kv_enabled.unwrap_or(false) {
        add_kv_imports(&mut linker)?;
    }

    if config.capabilities.atproto_enabled.unwrap_or(false) {
        add_atproto_imports(&mut linker)?;
    }

    Ok(linker)
}

fn add_wasi_imports(linker: &mut Linker<HostState>) -> Result<()> {
    use crate::imports::wasi;

    // fd_read - read from file descriptor
    linker
        .func_wrap(
            "wasi_snapshot_preview1",
            "fd_read",
            wasi::fd_read,
        )
        .map_err(to_napi_error)?;

    // fd_write - write to file descriptor
    linker
        .func_wrap(
            "wasi_snapshot_preview1",
            "fd_write",
            wasi::fd_write,
        )
        .map_err(to_napi_error)?;

    // fd_close - close file descriptor
    linker
        .func_wrap("wasi_snapshot_preview1", "fd_close", wasi::fd_close)
        .map_err(to_napi_error)?;

    // fd_fdstat_get - get fd stats
    linker
        .func_wrap(
            "wasi_snapshot_preview1",
            "fd_fdstat_get",
            wasi::fd_fdstat_get,
        )
        .map_err(to_napi_error)?;

    // fd_seek - seek in file
    linker
        .func_wrap("wasi_snapshot_preview1", "fd_seek", wasi::fd_seek)
        .map_err(to_napi_error)?;

    // fd_prestat_get - get prestat
    linker
        .func_wrap(
            "wasi_snapshot_preview1",
            "fd_prestat_get",
            wasi::fd_prestat_get,
        )
        .map_err(to_napi_error)?;

    // fd_prestat_dir_name - get prestat dir name
    linker
        .func_wrap(
            "wasi_snapshot_preview1",
            "fd_prestat_dir_name",
            wasi::fd_prestat_dir_name,
        )
        .map_err(to_napi_error)?;

    // environ_sizes_get - get environment sizes
    linker
        .func_wrap(
            "wasi_snapshot_preview1",
            "environ_sizes_get",
            wasi::environ_sizes_get,
        )
        .map_err(to_napi_error)?;

    // environ_get - get environment
    linker
        .func_wrap(
            "wasi_snapshot_preview1",
            "environ_get",
            wasi::environ_get,
        )
        .map_err(to_napi_error)?;

    // args_sizes_get - get argument sizes
    linker
        .func_wrap(
            "wasi_snapshot_preview1",
            "args_sizes_get",
            wasi::args_sizes_get,
        )
        .map_err(to_napi_error)?;

    // args_get - get arguments
    linker
        .func_wrap("wasi_snapshot_preview1", "args_get", wasi::args_get)
        .map_err(to_napi_error)?;

    // clock_time_get - get clock time (may trap if nondeterministic not allowed)
    linker
        .func_wrap(
            "wasi_snapshot_preview1",
            "clock_time_get",
            wasi::clock_time_get,
        )
        .map_err(to_napi_error)?;

    // random_get - get random bytes (may trap if nondeterministic not allowed)
    linker
        .func_wrap(
            "wasi_snapshot_preview1",
            "random_get",
            wasi::random_get,
        )
        .map_err(to_napi_error)?;

    // proc_exit - exit process
    linker
        .func_wrap("wasi_snapshot_preview1", "proc_exit", wasi::proc_exit)
        .map_err(to_napi_error)?;

    // sched_yield - yield
    linker
        .func_wrap("wasi_snapshot_preview1", "sched_yield", wasi::sched_yield)
        .map_err(to_napi_error)?;

    Ok(())
}

fn add_env_imports(linker: &mut Linker<HostState>) -> Result<()> {
    use crate::imports::env;

    linker
        .func_wrap("blue_func", "env_get", env::env_get)
        .map_err(to_napi_error)?;

    linker
        .func_wrap("blue_func", "env_get_len", env::env_get_len)
        .map_err(to_napi_error)?;

    Ok(())
}

fn add_http_imports(linker: &mut Linker<HostState>) -> Result<()> {
    use crate::imports::http;

    linker
        .func_wrap_async("blue_func", "http_fetch", http::http_fetch)
        .map_err(to_napi_error)?;

    linker
        .func_wrap("blue_func", "http_response_status", http::http_response_status)
        .map_err(to_napi_error)?;

    linker
        .func_wrap("blue_func", "http_response_body_len", http::http_response_body_len)
        .map_err(to_napi_error)?;

    linker
        .func_wrap("blue_func", "http_response_body_read", http::http_response_body_read)
        .map_err(to_napi_error)?;

    Ok(())
}

fn add_kv_imports(linker: &mut Linker<HostState>) -> Result<()> {
    use crate::imports::kv;

    linker
        .func_wrap_async("blue_func", "kv_get", kv::kv_get)
        .map_err(to_napi_error)?;

    linker
        .func_wrap_async("blue_func", "kv_set", kv::kv_set)
        .map_err(to_napi_error)?;

    linker
        .func_wrap_async("blue_func", "kv_delete", kv::kv_delete)
        .map_err(to_napi_error)?;

    Ok(())
}

fn add_atproto_imports(linker: &mut Linker<HostState>) -> Result<()> {
    use crate::imports::atproto;

    linker
        .func_wrap_async("blue_func", "atproto_resolve_handle", atproto::resolve_handle)
        .map_err(to_napi_error)?;

    linker
        .func_wrap_async("blue_func", "atproto_verify_signature", atproto::verify_signature)
        .map_err(to_napi_error)?;

    linker
        .func_wrap_async("blue_func", "atproto_create_record", atproto::create_record)
        .map_err(to_napi_error)?;

    Ok(())
}
