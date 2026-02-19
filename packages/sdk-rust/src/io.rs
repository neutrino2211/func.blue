//! Input/Output handling for func.blue functions

use crate::error::Error;
use serde::{de::DeserializeOwned, Serialize};
use std::io::{self, Read, Write};

/// Input data passed to the function
#[derive(Debug)]
pub struct Input {
    data: Vec<u8>,
}

impl Input {
    /// Read input from stdin
    pub fn read() -> io::Result<Self> {
        let mut data = Vec::new();
        io::stdin().read_to_end(&mut data)?;
        Ok(Self { data })
    }

    /// Get raw input bytes
    pub fn bytes(&self) -> &[u8] {
        &self.data
    }

    /// Get input as UTF-8 string
    pub fn text(&self) -> Result<&str, Error> {
        std::str::from_utf8(&self.data).map_err(|e| Error::Io(e.to_string()))
    }

    /// Parse input as JSON
    pub fn json<T: DeserializeOwned>(&self) -> Result<T, Error> {
        serde_json::from_slice(&self.data).map_err(|e| Error::Json(e.to_string()))
    }

    /// Check if input is empty
    pub fn is_empty(&self) -> bool {
        self.data.is_empty()
    }

    /// Get input length
    pub fn len(&self) -> usize {
        self.data.len()
    }
}

/// Output data returned from the function
#[derive(Debug)]
pub struct Output {
    data: Vec<u8>,
}

impl Output {
    /// Create output from raw bytes
    pub fn bytes(data: impl Into<Vec<u8>>) -> Self {
        Self { data: data.into() }
    }

    /// Create output from UTF-8 string
    pub fn text(s: impl AsRef<str>) -> Self {
        Self {
            data: s.as_ref().as_bytes().to_vec(),
        }
    }

    /// Create output from JSON-serializable value
    pub fn json<T: Serialize>(value: &T) -> Self {
        let data = serde_json::to_vec(value).unwrap_or_default();
        Self { data }
    }

    /// Create empty output
    pub fn empty() -> Self {
        Self { data: Vec::new() }
    }

    /// Write output to stdout
    pub fn write(self) -> io::Result<()> {
        io::stdout().write_all(&self.data)?;
        io::stdout().flush()
    }

    /// Get raw output bytes
    pub fn into_bytes(self) -> Vec<u8> {
        self.data
    }
}

impl Default for Output {
    fn default() -> Self {
        Self::empty()
    }
}

impl From<Vec<u8>> for Output {
    fn from(data: Vec<u8>) -> Self {
        Self::bytes(data)
    }
}

impl From<String> for Output {
    fn from(s: String) -> Self {
        Self::text(s)
    }
}

impl From<&str> for Output {
    fn from(s: &str) -> Self {
        Self::text(s)
    }
}
