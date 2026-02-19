//! HTTP imports for outbound requests

use std::future::Future;
use std::pin::Pin;
use wasmtime::{Caller, Trap};

use super::{HostState, HttpResponse};

/// Perform an HTTP fetch
pub fn http_fetch(
    mut caller: Caller<'_, HostState>,
    method_ptr: i32,
    method_len: i32,
    url_ptr: i32,
    url_len: i32,
    body_ptr: i32,
    body_len: i32,
) -> Pin<Box<dyn Future<Output = Result<i32, Trap>> + Send + '_>> {
    Box::pin(async move {
        let memory = match caller.get_export("memory") {
            Some(wasmtime::Extern::Memory(mem)) => mem,
            _ => return Err(Trap::new("no memory export")),
        };

        let data = memory.data(&caller);

        // Read method
        let method_offset = method_ptr as usize;
        let method_length = method_len as usize;
        if method_offset + method_length > data.len() {
            return Err(Trap::new("invalid method pointer"));
        }
        let method = std::str::from_utf8(&data[method_offset..method_offset + method_length])
            .map_err(|_| Trap::new("invalid method string"))?
            .to_string();

        // Read URL
        let url_offset = url_ptr as usize;
        let url_length = url_len as usize;
        if url_offset + url_length > data.len() {
            return Err(Trap::new("invalid url pointer"));
        }
        let url = std::str::from_utf8(&data[url_offset..url_offset + url_length])
            .map_err(|_| Trap::new("invalid url string"))?
            .to_string();

        // Parse URL and check if host is allowed
        let parsed_url = url::Url::parse(&url).map_err(|e| Trap::new(format!("invalid url: {}", e)))?;
        let host = parsed_url
            .host_str()
            .ok_or_else(|| Trap::new("url has no host"))?;

        if !caller.data().is_http_host_allowed(host) {
            return Err(Trap::new(format!(
                "HTTP host not allowed: {}",
                host
            )));
        }

        // Read body if present
        let body = if body_len > 0 {
            let body_offset = body_ptr as usize;
            let body_length = body_len as usize;
            if body_offset + body_length > data.len() {
                return Err(Trap::new("invalid body pointer"));
            }
            Some(data[body_offset..body_offset + body_length].to_vec())
        } else {
            None
        };

        // Get timeout from config
        let timeout_ms = caller
            .data()
            .config
            .capabilities
            .http
            .as_ref()
            .map(|h| h.timeout_ms)
            .unwrap_or(30000) as u64;

        // Perform the HTTP request
        let client = reqwest::Client::builder()
            .timeout(std::time::Duration::from_millis(timeout_ms))
            .build()
            .map_err(|e| Trap::new(format!("failed to create HTTP client: {}", e)))?;

        let mut request = match method.as_str() {
            "GET" => client.get(&url),
            "POST" => client.post(&url),
            "PUT" => client.put(&url),
            "DELETE" => client.delete(&url),
            "PATCH" => client.patch(&url),
            "HEAD" => client.head(&url),
            _ => return Err(Trap::new(format!("unsupported HTTP method: {}", method))),
        };

        if let Some(body) = body {
            request = request.body(body);
        }

        let response = request
            .send()
            .await
            .map_err(|e| Trap::new(format!("HTTP request failed: {}", e)))?;

        let status = response.status().as_u16();
        let headers = response
            .headers()
            .iter()
            .map(|(k, v)| {
                (
                    k.as_str().to_string(),
                    v.to_str().unwrap_or("").to_string(),
                )
            })
            .collect();
        let body = response
            .bytes()
            .await
            .map_err(|e| Trap::new(format!("failed to read response body: {}", e)))?
            .to_vec();

        // Store the response
        let response_id = caller.data().next_http_response_id;
        caller.data_mut().next_http_response_id += 1;
        caller.data_mut().http_responses.insert(
            response_id,
            HttpResponse {
                status,
                headers,
                body,
            },
        );

        Ok(response_id as i32)
    })
}

/// Get HTTP response status
pub fn http_response_status(caller: Caller<'_, HostState>, response_id: i32) -> i32 {
    match caller.data().http_responses.get(&(response_id as u32)) {
        Some(response) => response.status as i32,
        None => -1,
    }
}

/// Get HTTP response body length
pub fn http_response_body_len(caller: Caller<'_, HostState>, response_id: i32) -> i32 {
    match caller.data().http_responses.get(&(response_id as u32)) {
        Some(response) => response.body.len() as i32,
        None => -1,
    }
}

/// Read HTTP response body into buffer
pub fn http_response_body_read(
    mut caller: Caller<'_, HostState>,
    response_id: i32,
    buf_ptr: i32,
    buf_len: i32,
) -> i32 {
    let memory = match caller.get_export("memory") {
        Some(wasmtime::Extern::Memory(mem)) => mem,
        _ => return -1,
    };

    let body = match caller.data().http_responses.get(&(response_id as u32)) {
        Some(response) => response.body.clone(),
        None => return -1,
    };

    let buf_offset = buf_ptr as usize;
    let max_len = buf_len as usize;
    let copy_len = body.len().min(max_len);

    let data = memory.data_mut(&mut caller);
    if buf_offset + copy_len > data.len() {
        return -1;
    }

    data[buf_offset..buf_offset + copy_len].copy_from_slice(&body[..copy_len]);

    copy_len as i32
}
