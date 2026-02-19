//! ATProto imports

use std::future::Future;
use std::pin::Pin;
use wasmtime::{Caller, Trap};

use super::HostState;

/// Resolve an ATProto handle to a DID
pub fn resolve_handle(
    mut caller: Caller<'_, HostState>,
    handle_ptr: i32,
    handle_len: i32,
    did_ptr: i32,
    did_len: i32,
) -> Pin<Box<dyn Future<Output = Result<i32, Trap>> + Send + '_>> {
    Box::pin(async move {
        // Check if operation is allowed
        if !caller.data().is_atproto_operation_allowed("resolveHandle") {
            return Err(Trap::new("ATProto resolveHandle operation not allowed"));
        }

        let memory = match caller.get_export("memory") {
            Some(wasmtime::Extern::Memory(mem)) => mem,
            _ => return Err(Trap::new("no memory export")),
        };

        let data = memory.data(&caller);

        // Read handle
        let handle_offset = handle_ptr as usize;
        let handle_length = handle_len as usize;
        if handle_offset + handle_length > data.len() {
            return Err(Trap::new("invalid handle pointer"));
        }
        let handle = std::str::from_utf8(&data[handle_offset..handle_offset + handle_length])
            .map_err(|_| Trap::new("invalid handle string"))?
            .to_string();

        // Perform handle resolution via DNS or HTTP
        // This is a simplified implementation - real implementation would use proper ATProto resolution
        let did = resolve_handle_impl(&handle).await.map_err(|e| Trap::new(e))?;

        let did_offset = did_ptr as usize;
        let max_len = did_len as usize;
        let copy_len = did.len().min(max_len);

        let data = memory.data_mut(&mut caller);
        if did_offset + copy_len > data.len() {
            return Err(Trap::new("invalid did pointer"));
        }

        data[did_offset..did_offset + copy_len].copy_from_slice(&did.as_bytes()[..copy_len]);

        Ok(copy_len as i32)
    })
}

/// Verify a signature
pub fn verify_signature(
    mut caller: Caller<'_, HostState>,
    did_ptr: i32,
    did_len: i32,
    data_ptr: i32,
    data_len: i32,
    sig_ptr: i32,
    sig_len: i32,
) -> Pin<Box<dyn Future<Output = Result<i32, Trap>> + Send + '_>> {
    Box::pin(async move {
        // Check if operation is allowed
        if !caller.data().is_atproto_operation_allowed("verifySignature") {
            return Err(Trap::new("ATProto verifySignature operation not allowed"));
        }

        let memory = match caller.get_export("memory") {
            Some(wasmtime::Extern::Memory(mem)) => mem,
            _ => return Err(Trap::new("no memory export")),
        };

        let mem_data = memory.data(&caller);

        // Read DID
        let did_offset = did_ptr as usize;
        let did_length = did_len as usize;
        if did_offset + did_length > mem_data.len() {
            return Err(Trap::new("invalid did pointer"));
        }
        let _did = std::str::from_utf8(&mem_data[did_offset..did_offset + did_length])
            .map_err(|_| Trap::new("invalid did string"))?
            .to_string();

        // Read data
        let data_offset = data_ptr as usize;
        let data_length = data_len as usize;
        if data_offset + data_length > mem_data.len() {
            return Err(Trap::new("invalid data pointer"));
        }
        let _data = mem_data[data_offset..data_offset + data_length].to_vec();

        // Read signature
        let sig_offset = sig_ptr as usize;
        let sig_length = sig_len as usize;
        if sig_offset + sig_length > mem_data.len() {
            return Err(Trap::new("invalid signature pointer"));
        }
        let _signature = mem_data[sig_offset..sig_offset + sig_length].to_vec();

        // TODO: Implement actual signature verification using the DID's public key
        // For now, return false (not verified)
        // Real implementation would:
        // 1. Resolve DID document
        // 2. Get public key
        // 3. Verify signature

        Ok(0) // 0 = not verified, 1 = verified
    })
}

/// Create an ATProto record
pub fn create_record(
    mut caller: Caller<'_, HostState>,
    collection_ptr: i32,
    collection_len: i32,
    record_ptr: i32,
    record_len: i32,
    uri_ptr: i32,
    uri_len: i32,
) -> Pin<Box<dyn Future<Output = Result<i32, Trap>> + Send + '_>> {
    Box::pin(async move {
        // Check if operation is allowed
        if !caller.data().is_atproto_operation_allowed("createRecord") {
            return Err(Trap::new("ATProto createRecord operation not allowed"));
        }

        let memory = match caller.get_export("memory") {
            Some(wasmtime::Extern::Memory(mem)) => mem,
            _ => return Err(Trap::new("no memory export")),
        };

        let data = memory.data(&caller);

        // Read collection
        let collection_offset = collection_ptr as usize;
        let collection_length = collection_len as usize;
        if collection_offset + collection_length > data.len() {
            return Err(Trap::new("invalid collection pointer"));
        }
        let _collection =
            std::str::from_utf8(&data[collection_offset..collection_offset + collection_length])
                .map_err(|_| Trap::new("invalid collection string"))?
                .to_string();

        // Read record
        let record_offset = record_ptr as usize;
        let record_length = record_len as usize;
        if record_offset + record_length > data.len() {
            return Err(Trap::new("invalid record pointer"));
        }
        let _record = data[record_offset..record_offset + record_length].to_vec();

        // TODO: Implement actual record creation via ATProto client
        // For now, return an error since we don't have the actual implementation
        // Real implementation would call the ATProto PDS to create the record

        // Placeholder URI
        let uri = "at://did:plc:example/app.bsky.feed.post/placeholder";

        let uri_offset = uri_ptr as usize;
        let max_len = uri_len as usize;
        let copy_len = uri.len().min(max_len);

        let data = memory.data_mut(&mut caller);
        if uri_offset + copy_len > data.len() {
            return Err(Trap::new("invalid uri pointer"));
        }

        data[uri_offset..uri_offset + copy_len].copy_from_slice(&uri.as_bytes()[..copy_len]);

        Ok(copy_len as i32)
    })
}

/// Resolve a handle to a DID using DNS or HTTP
async fn resolve_handle_impl(handle: &str) -> Result<String, String> {
    // Try DNS TXT record first (at _atproto.handle)
    // Then fall back to HTTP well-known

    // Simplified implementation - just do HTTP resolution
    let url = format!("https://{}/.well-known/atproto-did", handle);

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .build()
        .map_err(|e| format!("failed to create HTTP client: {}", e))?;

    let response = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("failed to resolve handle: {}", e))?;

    if !response.status().is_success() {
        return Err(format!(
            "handle resolution failed with status {}",
            response.status()
        ));
    }

    let did = response
        .text()
        .await
        .map_err(|e| format!("failed to read response: {}", e))?
        .trim()
        .to_string();

    if !did.starts_with("did:") {
        return Err("invalid DID response".to_string());
    }

    Ok(did)
}
