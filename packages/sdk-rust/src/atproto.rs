//! ATProto operations for func.blue functions

use crate::error::Error;

// External functions provided by the host
extern "C" {
    fn atproto_resolve_handle(
        handle_ptr: *const u8,
        handle_len: i32,
        did_ptr: *mut u8,
        did_len: i32,
    ) -> i32;
    fn atproto_verify_signature(
        did_ptr: *const u8,
        did_len: i32,
        data_ptr: *const u8,
        data_len: i32,
        sig_ptr: *const u8,
        sig_len: i32,
    ) -> i32;
    fn atproto_create_record(
        collection_ptr: *const u8,
        collection_len: i32,
        record_ptr: *const u8,
        record_len: i32,
        uri_ptr: *mut u8,
        uri_len: i32,
    ) -> i32;
}

const MAX_DID_SIZE: usize = 2048;
const MAX_URI_SIZE: usize = 2048;

/// Resolve an ATProto handle to a DID
///
/// # Example
///
/// ```rust,no_run
/// use blue_func_sdk::atproto;
///
/// let did = atproto::resolve_handle("example.bsky.social")?;
/// ```
pub fn resolve_handle(handle: &str) -> Result<String, Error> {
    let handle_bytes = handle.as_bytes();
    let mut did = vec![0u8; MAX_DID_SIZE];

    let read_len = unsafe {
        atproto_resolve_handle(
            handle_bytes.as_ptr(),
            handle_bytes.len() as i32,
            did.as_mut_ptr(),
            did.len() as i32,
        )
    };

    if read_len < 0 {
        return Err(Error::Atproto(format!(
            "Failed to resolve handle: {}",
            handle
        )));
    }

    did.truncate(read_len as usize);
    String::from_utf8(did).map_err(|e| Error::Atproto(e.to_string()))
}

/// Verify a signature
///
/// # Example
///
/// ```rust,no_run
/// use blue_func_sdk::atproto;
///
/// let valid = atproto::verify_signature("did:plc:...", data, signature)?;
/// ```
pub fn verify_signature(did: &str, data: &[u8], signature: &[u8]) -> Result<bool, Error> {
    let did_bytes = did.as_bytes();

    let result = unsafe {
        atproto_verify_signature(
            did_bytes.as_ptr(),
            did_bytes.len() as i32,
            data.as_ptr(),
            data.len() as i32,
            signature.as_ptr(),
            signature.len() as i32,
        )
    };

    if result < 0 {
        return Err(Error::Atproto("Failed to verify signature".to_string()));
    }

    Ok(result > 0)
}

/// Create a record in the user's repository
///
/// # Example
///
/// ```rust,no_run
/// use blue_func_sdk::atproto;
/// use serde_json::json;
///
/// let record = json!({
///     "$type": "app.bsky.feed.post",
///     "text": "Hello from func.blue!",
///     "createdAt": "2024-01-01T00:00:00.000Z"
/// });
///
/// let uri = atproto::create_record("app.bsky.feed.post", &record)?;
/// ```
pub fn create_record(collection: &str, record: &serde_json::Value) -> Result<String, Error> {
    let collection_bytes = collection.as_bytes();
    let record_bytes = serde_json::to_vec(record)?;
    let mut uri = vec![0u8; MAX_URI_SIZE];

    let read_len = unsafe {
        atproto_create_record(
            collection_bytes.as_ptr(),
            collection_bytes.len() as i32,
            record_bytes.as_ptr(),
            record_bytes.len() as i32,
            uri.as_mut_ptr(),
            uri.len() as i32,
        )
    };

    if read_len < 0 {
        return Err(Error::Atproto("Failed to create record".to_string()));
    }

    uri.truncate(read_len as usize);
    String::from_utf8(uri).map_err(|e| Error::Atproto(e.to_string()))
}
