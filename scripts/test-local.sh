#!/bin/bash
# Local testing script for func.blue
#
# This script demonstrates the full workflow:
# 1. Build an example function
# 2. Start the dev platform
# 3. Deploy the function
# 4. Invoke the function

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"

echo "=== func.blue Local Testing ==="
echo ""

# Check for required tools
command -v cargo >/dev/null 2>&1 || { echo "Error: cargo is required but not installed."; exit 1; }
command -v curl >/dev/null 2>&1 || { echo "Error: curl is required but not installed."; exit 1; }

# Build the hello-world example
echo "Step 1: Building hello-world example..."
cd "$ROOT_DIR/examples/hello-world"

# Add wasm32-wasi target if not present
rustup target add wasm32-wasi 2>/dev/null || true

cargo build --target wasm32-wasi --release
WASM_PATH="$ROOT_DIR/examples/hello-world/target/wasm32-wasi/release/hello_world.wasm"

if [ ! -f "$WASM_PATH" ]; then
    echo "Error: WASM file not found at $WASM_PATH"
    exit 1
fi

echo "Built: $WASM_PATH"
echo "Size: $(du -h "$WASM_PATH" | cut -f1)"
echo ""

# Check if platform is running
PLATFORM_URL="http://localhost:3000"
echo "Step 2: Checking if platform is running at $PLATFORM_URL..."

if curl -s "$PLATFORM_URL/health" >/dev/null 2>&1; then
    echo "Platform is running!"
else
    echo ""
    echo "Platform is not running. Start it with:"
    echo ""
    echo "  cd $ROOT_DIR/packages/platform"
    echo "  pnpm dev"
    echo ""
    echo "Then re-run this script."
    exit 1
fi
echo ""

# Deploy the function
echo "Step 3: Deploying hello-world function..."
DEPLOY_RESPONSE=$(curl -s -F "wasm=@$WASM_PATH" -F "name=hello-world" "$PLATFORM_URL/dev/deploy")
echo "Response: $DEPLOY_RESPONSE"

DEPLOY_URI=$(echo "$DEPLOY_RESPONSE" | grep -o '"deployUri":"[^"]*"' | cut -d'"' -f4)
if [ -z "$DEPLOY_URI" ]; then
    echo "Error: Failed to get deploy URI"
    exit 1
fi
echo "Deploy URI: $DEPLOY_URI"
echo ""

# Invoke the function
echo "Step 4: Invoking function..."
echo ""

echo "Test 1: Default greeting"
curl -s -X POST "$PLATFORM_URL/xrpc/blue.func.invoke" \
    -H "Content-Type: application/json" \
    -d "{\"deploy\":\"$DEPLOY_URI\",\"input\":{}}" | jq .
echo ""

echo "Test 2: Custom name"
curl -s -X POST "$PLATFORM_URL/xrpc/blue.func.invoke" \
    -H "Content-Type: application/json" \
    -d "{\"deploy\":\"$DEPLOY_URI\",\"input\":{\"name\":\"func.blue\"}}" | jq .
echo ""

echo "=== Tests Complete ==="
