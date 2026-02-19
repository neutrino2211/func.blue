# @func.blue/sdk-assemblyscript

AssemblyScript SDK for writing func.blue WASM functions.

## Installation

```bash
npm install @func.blue/sdk-assemblyscript assemblyscript
```

## Usage

```typescript
import {
  readInput,
  writeOutput,
  getEnv,
  httpGet,
  kvGet,
  kvSet,
  resolveHandle
} from "@func.blue/sdk-assemblyscript";

@json
class Request {
  name: string | null = null;
}

@json
class Response {
  greeting: string = "";
}

export function handler(): void {
  const input = readInput();
  const request = JSON.parse<Request>(input);
  const name = request.name != null ? request.name! : "World";

  const response = new Response();
  response.greeting = "Hello, " + name + "!";

  writeOutput(JSON.stringify(response));
}
```

## Capabilities

### Environment Variables

```typescript
import { getEnv, hasEnv } from "@func.blue/sdk-assemblyscript";

const apiKey = getEnv("API_KEY");
if (apiKey != null) {
  // use apiKey
}
```

### HTTP Requests

```typescript
import { httpGet, HttpRequest, fetch } from "@func.blue/sdk-assemblyscript";

// Simple GET
const response = httpGet("https://api.example.com/data");
if (response.isSuccess()) {
  const data = response.json<MyData>();
}

// Custom request
const req = HttpRequest.post("https://api.example.com/data")
  .setHeader("Authorization", "Bearer token")
  .setJsonBody(myData);
const response = fetch(req);
```

### KV Storage

```typescript
import { kvGet, kvSet, kvDelete } from "@func.blue/sdk-assemblyscript";

// Set a value
kvSet("counter", "42");

// Set with TTL (1 hour)
kvSet("temp", "value", 3600000);

// Get a value
const value = kvGet("counter");

// Delete a value
kvDelete("counter");
```

### ATProto

```typescript
import { resolveHandle, createRecord } from "@func.blue/sdk-assemblyscript";

// Resolve a handle
const did = resolveHandle("example.bsky.social");

// Create a record
const uri = createRecord("app.bsky.feed.post", JSON.stringify({
  "$type": "app.bsky.feed.post",
  "text": "Hello from func.blue!",
  "createdAt": new Date().toISOString()
}));
```

## Building

Create an `asconfig.json`:

```json
{
  "targets": {
    "release": {
      "outFile": "build/release.wasm",
      "optimizeLevel": 3,
      "shrinkLevel": 2
    }
  },
  "options": {
    "bindings": "raw"
  }
}
```

Then build:

```bash
npx asc assembly/index.ts --target release
```

## License

MIT
