//! Scheduled Poster example for func.blue
//!
//! Posts to Bluesky on a cron schedule.

use blue_func_sdk::{atproto, env, Input, Output};
use serde::{Deserialize, Serialize};
use serde_json::json;

#[derive(Deserialize)]
struct ScheduleInput {
    #[serde(rename = "type")]
    input_type: String,
    schedule: Option<ScheduleInfo>,
}

#[derive(Deserialize)]
struct ScheduleInfo {
    uri: String,
    cron: String,
    #[serde(rename = "triggeredAt")]
    triggered_at: String,
    input: Option<serde_json::Value>,
}

#[derive(Serialize)]
struct Response {
    success: bool,
    message: String,
    post_uri: Option<String>,
}

#[blue_func_sdk::main]
fn handler(input: Input) -> Output {
    let schedule_input: ScheduleInput = match input.json() {
        Ok(s) => s,
        Err(e) => {
            return Output::json(&Response {
                success: false,
                message: format!("Invalid input: {}", e),
                post_uri: None,
            });
        }
    };

    // Only process scheduled triggers
    if schedule_input.input_type != "scheduled" {
        return Output::json(&Response {
            success: false,
            message: "Not a scheduled trigger".to_string(),
            post_uri: None,
        });
    }

    let schedule = match schedule_input.schedule {
        Some(s) => s,
        None => {
            return Output::json(&Response {
                success: false,
                message: "Missing schedule info".to_string(),
                post_uri: None,
            });
        }
    };

    // Get post text from env or schedule input
    let post_text = schedule
        .input
        .and_then(|i| i.get("text").and_then(|t| t.as_str()).map(String::from))
        .or_else(|| env::get("POST_TEXT").ok())
        .unwrap_or_else(|| {
            format!(
                "Automated post from func.blue at {}",
                schedule.triggered_at
            )
        });

    // Create the post record
    let record = json!({
        "$type": "app.bsky.feed.post",
        "text": post_text,
        "createdAt": schedule.triggered_at,
    });

    match atproto::create_record("app.bsky.feed.post", &record) {
        Ok(uri) => Output::json(&Response {
            success: true,
            message: "Post created successfully".to_string(),
            post_uri: Some(uri),
        }),
        Err(e) => Output::json(&Response {
            success: false,
            message: format!("Failed to create post: {}", e),
            post_uri: None,
        }),
    }
}
