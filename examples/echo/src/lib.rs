//! Echo example for func.blue
//!
//! Returns the input as output, demonstrating basic I/O.

use blue_func_sdk::{Input, Output};
use serde::{Deserialize, Serialize};

#[derive(Deserialize, Serialize)]
struct EchoResponse {
    echo: serde_json::Value,
    received_bytes: usize,
}

#[blue_func_sdk::main]
fn handler(input: Input) -> Output {
    let received_bytes = input.len();

    // Try to parse as JSON, otherwise return as string
    let echo = match input.json::<serde_json::Value>() {
        Ok(value) => value,
        Err(_) => match input.text() {
            Ok(text) => serde_json::Value::String(text.to_string()),
            Err(_) => serde_json::Value::Null,
        },
    };

    Output::json(&EchoResponse {
        echo,
        received_bytes,
    })
}
