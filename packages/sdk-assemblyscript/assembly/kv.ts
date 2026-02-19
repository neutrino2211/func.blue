/**
 * KV storage for func.blue functions
 */

// Host imports
@external("blue_func", "kv_get")
declare function kv_get(key_ptr: usize, key_len: i32, value_ptr: usize, value_len: i32): i32;

@external("blue_func", "kv_set")
declare function kv_set(
  key_ptr: usize,
  key_len: i32,
  value_ptr: usize,
  value_len: i32,
  ttl_ms: i64
): i32;

@external("blue_func", "kv_delete")
declare function kv_delete(key_ptr: usize, key_len: i32): i32;

const MAX_VALUE_SIZE: i32 = 1024 * 1024; // 1MB

/**
 * Get a value from KV storage
 */
export function kvGet(key: string): string | null {
  const keyBytes = String.UTF8.encode(key);
  const valueBuffer = new ArrayBuffer(MAX_VALUE_SIZE);

  const readLen = kv_get(
    changetype<usize>(keyBytes),
    keyBytes.byteLength,
    changetype<usize>(valueBuffer),
    MAX_VALUE_SIZE
  );

  if (readLen < 0) {
    return null;
  }

  return String.UTF8.decode(valueBuffer.slice(0, readLen));
}

/**
 * Get a JSON value from KV storage
 */
export function kvGetJson<T>(key: string): T | null {
  const value = kvGet(key);
  if (value == null) {
    return null;
  }
  return JSON.parse<T>(value);
}

/**
 * Set a value in KV storage
 */
export function kvSet(key: string, value: string, ttlMs: i64 = 0): bool {
  const keyBytes = String.UTF8.encode(key);
  const valueBytes = String.UTF8.encode(value);

  const result = kv_set(
    changetype<usize>(keyBytes),
    keyBytes.byteLength,
    changetype<usize>(valueBytes),
    valueBytes.byteLength,
    ttlMs
  );

  return result >= 0;
}

/**
 * Set a JSON value in KV storage
 */
export function kvSetJson<T>(key: string, value: T, ttlMs: i64 = 0): bool {
  return kvSet(key, JSON.stringify(value), ttlMs);
}

/**
 * Delete a value from KV storage
 */
export function kvDelete(key: string): bool {
  const keyBytes = String.UTF8.encode(key);

  const result = kv_delete(changetype<usize>(keyBytes), keyBytes.byteLength);

  return result > 0;
}
