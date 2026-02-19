//! KV storage for func.blue functions

use crate::error::Error;
use serde::{de::DeserializeOwned, Serialize};

// External functions provided by the host
extern "C" {
    fn kv_get(key_ptr: *const u8, key_len: i32, value_ptr: *mut u8, value_len: i32) -> i32;
    fn kv_set(
        key_ptr: *const u8,
        key_len: i32,
        value_ptr: *const u8,
        value_len: i32,
        ttl_ms: i64,
    ) -> i32;
    fn kv_delete(key_ptr: *const u8, key_len: i32) -> i32;
}

const MAX_VALUE_SIZE: usize = 1024 * 1024; // 1MB max value size

/// Get a value from KV storage
///
/// # Example
///
/// ```rust,no_run
/// use blue_func_sdk::kv;
///
/// let value = kv::get("my-key")?;
/// ```
pub fn get(key: &str) -> Result<Option<Vec<u8>>, Error> {
    let key_bytes = key.as_bytes();
    let mut value = vec![0u8; MAX_VALUE_SIZE];

    let read_len = unsafe {
        kv_get(
            key_bytes.as_ptr(),
            key_bytes.len() as i32,
            value.as_mut_ptr(),
            value.len() as i32,
        )
    };

    if read_len < 0 {
        return Ok(None);
    }

    value.truncate(read_len as usize);
    Ok(Some(value))
}

/// Get a value from KV storage as a string
pub fn get_string(key: &str) -> Result<Option<String>, Error> {
    match get(key)? {
        Some(bytes) => {
            let s = String::from_utf8(bytes).map_err(|e| Error::Kv(e.to_string()))?;
            Ok(Some(s))
        }
        None => Ok(None),
    }
}

/// Get a value from KV storage and deserialize as JSON
pub fn get_json<T: DeserializeOwned>(key: &str) -> Result<Option<T>, Error> {
    match get(key)? {
        Some(bytes) => {
            let value = serde_json::from_slice(&bytes)?;
            Ok(Some(value))
        }
        None => Ok(None),
    }
}

/// Set a value in KV storage
///
/// # Example
///
/// ```rust,no_run
/// use blue_func_sdk::kv;
///
/// kv::set("my-key", b"my-value")?;
/// ```
pub fn set(key: &str, value: &[u8]) -> Result<(), Error> {
    set_with_ttl(key, value, 0)
}

/// Set a value in KV storage with a TTL
pub fn set_with_ttl(key: &str, value: &[u8], ttl_ms: i64) -> Result<(), Error> {
    let key_bytes = key.as_bytes();

    let result = unsafe {
        kv_set(
            key_bytes.as_ptr(),
            key_bytes.len() as i32,
            value.as_ptr(),
            value.len() as i32,
            ttl_ms,
        )
    };

    if result < 0 {
        return Err(Error::Kv("Failed to set KV value".to_string()));
    }

    Ok(())
}

/// Set a string value in KV storage
pub fn set_string(key: &str, value: &str) -> Result<(), Error> {
    set(key, value.as_bytes())
}

/// Set a JSON value in KV storage
pub fn set_json<T: Serialize>(key: &str, value: &T) -> Result<(), Error> {
    let bytes = serde_json::to_vec(value)?;
    set(key, &bytes)
}

/// Delete a value from KV storage
///
/// # Example
///
/// ```rust,no_run
/// use blue_func_sdk::kv;
///
/// kv::delete("my-key")?;
/// ```
pub fn delete(key: &str) -> Result<bool, Error> {
    let key_bytes = key.as_bytes();

    let result = unsafe { kv_delete(key_bytes.as_ptr(), key_bytes.len() as i32) };

    Ok(result > 0)
}
