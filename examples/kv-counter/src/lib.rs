//! KV Counter example for func.blue
//!
//! Demonstrates persistent storage using KV.

use blue_func_sdk::{kv, Input, Output};
use serde::{Deserialize, Serialize};

const COUNTER_KEY: &str = "counter";

#[derive(Deserialize)]
struct Request {
    action: Option<String>,
    amount: Option<i64>,
}

#[derive(Serialize)]
struct Response {
    counter: i64,
    action: String,
}

#[blue_func_sdk::main]
fn handler(input: Input) -> Output {
    let request: Request = input.json().unwrap_or(Request {
        action: None,
        amount: None,
    });

    let action = request.action.unwrap_or_else(|| "get".to_string());
    let amount = request.amount.unwrap_or(1);

    // Get current counter value
    let mut counter: i64 = kv::get_json(COUNTER_KEY).unwrap_or(Some(0)).unwrap_or(0);

    // Perform action
    let action_performed = match action.as_str() {
        "increment" | "inc" => {
            counter += amount;
            kv::set_json(COUNTER_KEY, &counter).ok();
            "incremented"
        }
        "decrement" | "dec" => {
            counter -= amount;
            kv::set_json(COUNTER_KEY, &counter).ok();
            "decremented"
        }
        "reset" => {
            counter = 0;
            kv::set_json(COUNTER_KEY, &counter).ok();
            "reset"
        }
        "set" => {
            counter = amount;
            kv::set_json(COUNTER_KEY, &counter).ok();
            "set"
        }
        _ => "get",
    };

    Output::json(&Response {
        counter,
        action: action_performed.to_string(),
    })
}
