//! Hello World example for func.blue
//!
//! A minimal function that returns a greeting.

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
