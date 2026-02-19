//! Feed Filter example for func.blue
//!
//! An event-driven function that filters posts based on criteria.
//! Triggered by ATProto events via subscriptions.

use blue_func_sdk::{kv, Input, Output};
use serde::{Deserialize, Serialize};

#[derive(Deserialize)]
struct EventInput {
    #[serde(rename = "type")]
    input_type: String,
    event: Option<Event>,
}

#[derive(Deserialize)]
struct Event {
    did: String,
    collection: String,
    operation: String,
    rkey: String,
    record: Option<serde_json::Value>,
}

#[derive(Deserialize)]
struct PostRecord {
    text: Option<String>,
    langs: Option<Vec<String>>,
}

#[derive(Serialize)]
struct Response {
    processed: bool,
    action: String,
    details: Option<String>,
}

// Keywords to filter
const FILTER_KEYWORDS: &[&str] = &["spam", "scam", "free money"];

#[blue_func_sdk::main]
fn handler(input: Input) -> Output {
    let event_input: EventInput = match input.json() {
        Ok(e) => e,
        Err(_) => {
            return Output::json(&Response {
                processed: false,
                action: "error".to_string(),
                details: Some("Invalid input format".to_string()),
            });
        }
    };

    // Only process event triggers
    if event_input.input_type != "event" {
        return Output::json(&Response {
            processed: false,
            action: "skipped".to_string(),
            details: Some("Not an event trigger".to_string()),
        });
    }

    let event = match event_input.event {
        Some(e) => e,
        None => {
            return Output::json(&Response {
                processed: false,
                action: "error".to_string(),
                details: Some("Missing event data".to_string()),
            });
        }
    };

    // Only process post creations
    if event.collection != "app.bsky.feed.post" || event.operation != "create" {
        return Output::json(&Response {
            processed: false,
            action: "skipped".to_string(),
            details: Some(format!(
                "Not a post creation: {}/{}",
                event.collection, event.operation
            )),
        });
    }

    // Parse the post record
    let record: PostRecord = match event.record {
        Some(r) => match serde_json::from_value(r) {
            Ok(p) => p,
            Err(_) => {
                return Output::json(&Response {
                    processed: false,
                    action: "error".to_string(),
                    details: Some("Failed to parse post record".to_string()),
                });
            }
        },
        None => {
            return Output::json(&Response {
                processed: false,
                action: "skipped".to_string(),
                details: Some("No record data".to_string()),
            });
        }
    };

    // Check for filtered keywords
    let text = record.text.unwrap_or_default().to_lowercase();
    let mut matched_keywords = Vec::new();

    for keyword in FILTER_KEYWORDS {
        if text.contains(keyword) {
            matched_keywords.push(*keyword);
        }
    }

    if matched_keywords.is_empty() {
        // Post passes filter - store it
        let key = format!("post:{}:{}", event.did, event.rkey);
        let _ = kv::set_string(&key, &text);

        Output::json(&Response {
            processed: true,
            action: "allowed".to_string(),
            details: Some("Post passed all filters".to_string()),
        })
    } else {
        // Post filtered
        Output::json(&Response {
            processed: true,
            action: "filtered".to_string(),
            details: Some(format!("Matched keywords: {}", matched_keywords.join(", "))),
        })
    }
}
