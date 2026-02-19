//! HTTP Proxy example for func.blue
//!
//! Demonstrates fetching data from external APIs.

use blue_func_sdk::{env, http, Input, Output};
use serde::{Deserialize, Serialize};

#[derive(Deserialize)]
struct Request {
    url: Option<String>,
}

#[derive(Serialize)]
struct Response {
    status: u16,
    data: serde_json::Value,
}

#[derive(Serialize)]
struct ErrorResponse {
    error: String,
}

#[blue_func_sdk::main]
fn handler(input: Input) -> Output {
    let request: Request = match input.json() {
        Ok(r) => r,
        Err(e) => {
            return Output::json(&ErrorResponse {
                error: format!("Invalid input: {}", e),
            });
        }
    };

    // Default to httpbin if no URL provided
    let url = request
        .url
        .unwrap_or_else(|| "https://httpbin.org/get".to_string());

    // Check if we have an API token
    let mut req = http::Request::get(&url);
    if let Ok(token) = env::get("API_TOKEN") {
        req = req.header("Authorization", format!("Bearer {}", token));
    }

    // Fetch the URL
    match http::fetch(req) {
        Ok(response) => {
            let data = response.json::<serde_json::Value>().unwrap_or(serde_json::Value::Null);
            Output::json(&Response {
                status: response.status,
                data,
            })
        }
        Err(e) => Output::json(&ErrorResponse {
            error: format!("HTTP error: {}", e),
        }),
    }
}
