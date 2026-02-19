//! Environment variable access for func.blue functions

use crate::error::Error;

// External functions provided by the host
extern "C" {
    fn env_get_len(key_ptr: *const u8, key_len: i32) -> i32;
    fn env_get(key_ptr: *const u8, key_len: i32, value_ptr: *mut u8, value_len: i32) -> i32;
}

/// Get an environment variable value
///
/// # Example
///
/// ```rust,no_run
/// use blue_func_sdk::env;
///
/// let api_key = env::get("API_KEY")?;
/// ```
pub fn get(key: &str) -> Result<String, Error> {
    let key_bytes = key.as_bytes();

    // Get the length of the value
    let value_len = unsafe { env_get_len(key_bytes.as_ptr(), key_bytes.len() as i32) };

    if value_len < 0 {
        return Err(Error::Env(format!("Environment variable '{}' not found", key)));
    }

    // Allocate buffer for the value
    let mut value = vec![0u8; value_len as usize];

    // Get the value
    let read_len = unsafe {
        env_get(
            key_bytes.as_ptr(),
            key_bytes.len() as i32,
            value.as_mut_ptr(),
            value_len,
        )
    };

    if read_len < 0 {
        return Err(Error::Env(format!(
            "Failed to read environment variable '{}'",
            key
        )));
    }

    value.truncate(read_len as usize);
    String::from_utf8(value).map_err(|e| Error::Env(e.to_string()))
}

/// Get an environment variable value, returning None if not found
pub fn get_opt(key: &str) -> Option<String> {
    get(key).ok()
}

/// Check if an environment variable is set
pub fn has(key: &str) -> bool {
    let key_bytes = key.as_bytes();
    unsafe { env_get_len(key_bytes.as_ptr(), key_bytes.len() as i32) >= 0 }
}
