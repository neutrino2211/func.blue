//! HTTP client for func.blue functions

use crate::error::Error;
use serde::{Deserialize, Serialize};

// External functions provided by the host
extern "C" {
    fn http_fetch(
        method_ptr: *const u8,
        method_len: i32,
        url_ptr: *const u8,
        url_len: i32,
        body_ptr: *const u8,
        body_len: i32,
    ) -> i32;
    fn http_response_status(response_id: i32) -> i32;
    fn http_response_body_len(response_id: i32) -> i32;
    fn http_response_body_read(response_id: i32, buf_ptr: *mut u8, buf_len: i32) -> i32;
}

/// HTTP request configuration
#[derive(Debug, Clone)]
pub struct Request {
    pub url: String,
    pub method: Method,
    pub headers: Vec<(String, String)>,
    pub body: Option<Vec<u8>>,
}

impl Request {
    /// Create a new GET request
    pub fn get(url: impl Into<String>) -> Self {
        Self {
            url: url.into(),
            method: Method::Get,
            headers: Vec::new(),
            body: None,
        }
    }

    /// Create a new POST request
    pub fn post(url: impl Into<String>) -> Self {
        Self {
            url: url.into(),
            method: Method::Post,
            headers: Vec::new(),
            body: None,
        }
    }

    /// Add a header
    pub fn header(mut self, name: impl Into<String>, value: impl Into<String>) -> Self {
        self.headers.push((name.into(), value.into()));
        self
    }

    /// Set the request body
    pub fn body(mut self, body: impl Into<Vec<u8>>) -> Self {
        self.body = Some(body.into());
        self
    }

    /// Set JSON body
    pub fn json<T: Serialize>(mut self, value: &T) -> Result<Self, Error> {
        let body = serde_json::to_vec(value)?;
        self.body = Some(body);
        self.headers
            .push(("Content-Type".to_string(), "application/json".to_string()));
        Ok(self)
    }
}

/// HTTP method
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Method {
    Get,
    Post,
    Put,
    Delete,
    Patch,
    Head,
}

impl Method {
    fn as_str(&self) -> &'static str {
        match self {
            Method::Get => "GET",
            Method::Post => "POST",
            Method::Put => "PUT",
            Method::Delete => "DELETE",
            Method::Patch => "PATCH",
            Method::Head => "HEAD",
        }
    }
}

/// HTTP response
#[derive(Debug)]
pub struct Response {
    pub status: u16,
    pub body: Vec<u8>,
}

impl Response {
    /// Get response body as string
    pub fn text(&self) -> Result<&str, Error> {
        std::str::from_utf8(&self.body).map_err(|e| Error::Http(e.to_string()))
    }

    /// Parse response body as JSON
    pub fn json<T: for<'de> Deserialize<'de>>(&self) -> Result<T, Error> {
        serde_json::from_slice(&self.body).map_err(|e| Error::Json(e.to_string()))
    }

    /// Check if response is successful (2xx)
    pub fn is_success(&self) -> bool {
        (200..300).contains(&self.status)
    }
}

/// Perform an HTTP request
///
/// # Example
///
/// ```rust,no_run
/// use blue_func_sdk::http::{self, Request};
///
/// let response = http::fetch(Request::get("https://api.example.com/data"))?;
/// let data: MyData = response.json()?;
/// ```
pub fn fetch(request: Request) -> Result<Response, Error> {
    let method = request.method.as_str();
    let method_bytes = method.as_bytes();
    let url_bytes = request.url.as_bytes();

    let (body_ptr, body_len) = match &request.body {
        Some(body) => (body.as_ptr(), body.len() as i32),
        None => (std::ptr::null(), 0),
    };

    let response_id = unsafe {
        http_fetch(
            method_bytes.as_ptr(),
            method_bytes.len() as i32,
            url_bytes.as_ptr(),
            url_bytes.len() as i32,
            body_ptr,
            body_len,
        )
    };

    if response_id < 0 {
        return Err(Error::Http("HTTP request failed".to_string()));
    }

    // Get response status
    let status = unsafe { http_response_status(response_id) };
    if status < 0 {
        return Err(Error::Http("Failed to get response status".to_string()));
    }

    // Get response body
    let body_len = unsafe { http_response_body_len(response_id) };
    if body_len < 0 {
        return Err(Error::Http("Failed to get response body length".to_string()));
    }

    let mut body = vec![0u8; body_len as usize];
    if body_len > 0 {
        let read_len =
            unsafe { http_response_body_read(response_id, body.as_mut_ptr(), body_len) };
        if read_len < 0 {
            return Err(Error::Http("Failed to read response body".to_string()));
        }
        body.truncate(read_len as usize);
    }

    Ok(Response {
        status: status as u16,
        body,
    })
}

/// Convenience function for GET requests
pub fn get(url: impl Into<String>) -> Result<Response, Error> {
    fetch(Request::get(url))
}

/// Convenience function for POST requests with JSON body
pub fn post_json<T: Serialize>(url: impl Into<String>, body: &T) -> Result<Response, Error> {
    fetch(Request::post(url).json(body)?)
}
