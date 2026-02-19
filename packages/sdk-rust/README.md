# blue-func-sdk

Rust SDK for writing func.blue WASM functions.

## Installation

Add to your `Cargo.toml`:

```toml
[dependencies]
blue-func-sdk = "0.1"
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
```

## Usage

```rust
use blue_func_sdk::{Input, Output};
use serde::{Deserialize, Serialize};

#[derive(Deserialize)]
struct Request {
    name: Option<String>,
}

#[derive(Serialize)]
struct Response {
    greeting: String,
}

#[blue_func_sdk::main]
fn handler(input: Input) -> Output {
    let request: Request = input.json().unwrap_or(Request { name: None });
    let name = request.name.unwrap_or_else(|| "World".to_string());

    Output::json(&Response {
        greeting: format!("Hello, {}!", name),
    })
}
```

## Capabilities

### Environment Variables

```rust
use blue_func_sdk::env;

let api_key = env::get("API_KEY")?;
```

### HTTP Requests

```rust
use blue_func_sdk::http::{self, Request};

let response = http::fetch(Request::get("https://api.example.com/data"))?;
let data: MyData = response.json()?;
```

### KV Storage

```rust
use blue_func_sdk::kv;

// Set a value
kv::set("counter", b"42")?;

// Get a value
let value = kv::get("counter")?;

// Delete a value
kv::delete("counter")?;
```

### ATProto

```rust
use blue_func_sdk::atproto;

// Resolve a handle
let did = atproto::resolve_handle("example.bsky.social")?;

// Verify a signature
let valid = atproto::verify_signature(did, data, signature)?;
```

## Building

```bash
cargo build --target wasm32-wasi --release
```

## License

MIT
