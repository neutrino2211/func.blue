//! Environment variable imports

use wasmtime::Caller;

use super::HostState;

/// Get the length of an environment variable value
pub fn env_get_len(caller: Caller<'_, HostState>, key_ptr: i32, key_len: i32) -> i32 {
    let memory = match caller.get_export("memory") {
        Some(wasmtime::Extern::Memory(mem)) => mem,
        _ => return -1,
    };

    let data = memory.data(&caller);
    let key_offset = key_ptr as usize;
    let key_length = key_len as usize;

    if key_offset + key_length > data.len() {
        return -1;
    }

    let key = match std::str::from_utf8(&data[key_offset..key_offset + key_length]) {
        Ok(s) => s,
        Err(_) => return -1,
    };

    match caller.data().env_vars.get(key) {
        Some(value) => value.len() as i32,
        None => -1,
    }
}

/// Get an environment variable value
pub fn env_get(
    mut caller: Caller<'_, HostState>,
    key_ptr: i32,
    key_len: i32,
    value_ptr: i32,
    value_len: i32,
) -> i32 {
    let memory = match caller.get_export("memory") {
        Some(wasmtime::Extern::Memory(mem)) => mem,
        _ => return -1,
    };

    let data = memory.data(&caller);
    let key_offset = key_ptr as usize;
    let key_length = key_len as usize;

    if key_offset + key_length > data.len() {
        return -1;
    }

    let key = match std::str::from_utf8(&data[key_offset..key_offset + key_length]) {
        Ok(s) => s.to_string(),
        Err(_) => return -1,
    };

    let value = match caller.data().env_vars.get(&key) {
        Some(v) => v.clone(),
        None => return -1,
    };

    let value_offset = value_ptr as usize;
    let max_len = value_len as usize;
    let copy_len = value.len().min(max_len);

    let data = memory.data_mut(&mut caller);
    if value_offset + copy_len > data.len() {
        return -1;
    }

    data[value_offset..value_offset + copy_len].copy_from_slice(&value.as_bytes()[..copy_len]);

    copy_len as i32
}
