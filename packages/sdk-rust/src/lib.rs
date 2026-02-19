//! func.blue SDK for Rust
//!
//! This SDK provides utilities for writing WASM functions that run on func.blue platforms.
//!
//! # Example
//!
//! ```rust,no_run
//! use blue_func_sdk::{Input, Output};
//! use serde::{Deserialize, Serialize};
//!
//! #[derive(Deserialize)]
//! struct Request {
//!     name: Option<String>,
//! }
//!
//! #[derive(Serialize)]
//! struct Response {
//!     greeting: String,
//! }
//!
//! #[blue_func_sdk::main]
//! fn handler(input: Input) -> Output {
//!     let request: Request = input.json().unwrap_or(Request { name: None });
//!     let name = request.name.unwrap_or_else(|| "World".to_string());
//!
//!     Output::json(&Response {
//!         greeting: format!("Hello, {}!", name),
//!     })
//! }
//! ```

pub mod atproto;
pub mod env;
pub mod error;
pub mod http;
pub mod io;
pub mod kv;

pub use blue_func_sdk_macros::main;
pub use error::Error;
pub use io::{Input, Output};

/// Result type for func.blue operations
pub type Result<T> = std::result::Result<T, Error>;
