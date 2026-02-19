//! Error types for func.blue SDK

use std::fmt;

/// Error type for func.blue operations
#[derive(Debug)]
pub enum Error {
    /// I/O error
    Io(String),
    /// JSON parsing error
    Json(String),
    /// HTTP error
    Http(String),
    /// KV storage error
    Kv(String),
    /// ATProto error
    Atproto(String),
    /// Environment variable error
    Env(String),
    /// Capability denied
    CapabilityDenied(String),
    /// Other error
    Other(String),
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Error::Io(msg) => write!(f, "I/O error: {}", msg),
            Error::Json(msg) => write!(f, "JSON error: {}", msg),
            Error::Http(msg) => write!(f, "HTTP error: {}", msg),
            Error::Kv(msg) => write!(f, "KV error: {}", msg),
            Error::Atproto(msg) => write!(f, "ATProto error: {}", msg),
            Error::Env(msg) => write!(f, "Environment error: {}", msg),
            Error::CapabilityDenied(msg) => write!(f, "Capability denied: {}", msg),
            Error::Other(msg) => write!(f, "{}", msg),
        }
    }
}

impl std::error::Error for Error {}

impl From<std::io::Error> for Error {
    fn from(err: std::io::Error) -> Self {
        Error::Io(err.to_string())
    }
}

impl From<serde_json::Error> for Error {
    fn from(err: serde_json::Error) -> Self {
        Error::Json(err.to_string())
    }
}
