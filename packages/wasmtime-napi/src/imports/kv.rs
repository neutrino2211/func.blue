//! KV storage imports

use std::future::Future;
use std::pin::Pin;
use wasmtime::{Caller, Trap};

use super::HostState;

/// Get a value from KV storage
pub fn kv_get(
    mut caller: Caller<'_, HostState>,
    key_ptr: i32,
    key_len: i32,
    value_ptr: i32,
    value_len: i32,
) -> Pin<Box<dyn Future<Output = Result<i32, Trap>> + Send + '_>> {
    Box::pin(async move {
        let memory = match caller.get_export("memory") {
            Some(wasmtime::Extern::Memory(mem)) => mem,
            _ => return Err(Trap::new("no memory export")),
        };

        let data = memory.data(&caller);

        // Read key
        let key_offset = key_ptr as usize;
        let key_length = key_len as usize;
        if key_offset + key_length > data.len() {
            return Err(Trap::new("invalid key pointer"));
        }
        let key = std::str::from_utf8(&data[key_offset..key_offset + key_length])
            .map_err(|_| Trap::new("invalid key string"))?
            .to_string();

        // Get value from KV store
        let value = match caller.data().kv_store.get(&key) {
            Some(v) => v.clone(),
            None => return Ok(-1), // Key not found
        };

        let value_offset = value_ptr as usize;
        let max_len = value_len as usize;
        let copy_len = value.len().min(max_len);

        let data = memory.data_mut(&mut caller);
        if value_offset + copy_len > data.len() {
            return Err(Trap::new("invalid value pointer"));
        }

        data[value_offset..value_offset + copy_len].copy_from_slice(&value[..copy_len]);

        Ok(copy_len as i32)
    })
}

/// Set a value in KV storage
pub fn kv_set(
    mut caller: Caller<'_, HostState>,
    key_ptr: i32,
    key_len: i32,
    value_ptr: i32,
    value_len: i32,
    _ttl_ms: i64,
) -> Pin<Box<dyn Future<Output = Result<i32, Trap>> + Send + '_>> {
    Box::pin(async move {
        let memory = match caller.get_export("memory") {
            Some(wasmtime::Extern::Memory(mem)) => mem,
            _ => return Err(Trap::new("no memory export")),
        };

        let data = memory.data(&caller);

        // Read key
        let key_offset = key_ptr as usize;
        let key_length = key_len as usize;
        if key_offset + key_length > data.len() {
            return Err(Trap::new("invalid key pointer"));
        }
        let key = std::str::from_utf8(&data[key_offset..key_offset + key_length])
            .map_err(|_| Trap::new("invalid key string"))?
            .to_string();

        // Read value
        let value_offset = value_ptr as usize;
        let value_length = value_len as usize;
        if value_offset + value_length > data.len() {
            return Err(Trap::new("invalid value pointer"));
        }
        let value = data[value_offset..value_offset + value_length].to_vec();

        // Store in KV
        // Note: TTL is tracked but actual expiration would be handled by the platform
        caller.data_mut().kv_store.insert(key, value);

        Ok(0)
    })
}

/// Delete a value from KV storage
pub fn kv_delete(
    mut caller: Caller<'_, HostState>,
    key_ptr: i32,
    key_len: i32,
) -> Pin<Box<dyn Future<Output = Result<i32, Trap>> + Send + '_>> {
    Box::pin(async move {
        let memory = match caller.get_export("memory") {
            Some(wasmtime::Extern::Memory(mem)) => mem,
            _ => return Err(Trap::new("no memory export")),
        };

        let data = memory.data(&caller);

        // Read key
        let key_offset = key_ptr as usize;
        let key_length = key_len as usize;
        if key_offset + key_length > data.len() {
            return Err(Trap::new("invalid key pointer"));
        }
        let key = std::str::from_utf8(&data[key_offset..key_offset + key_length])
            .map_err(|_| Trap::new("invalid key string"))?
            .to_string();

        // Delete from KV
        let existed = caller.data_mut().kv_store.remove(&key).is_some();

        Ok(if existed { 1 } else { 0 })
    })
}
