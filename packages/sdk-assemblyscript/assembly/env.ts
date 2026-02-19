/**
 * Environment variable access for func.blue functions
 */

// Host imports
@external("blue_func", "env_get_len")
declare function env_get_len(key_ptr: usize, key_len: i32): i32;

@external("blue_func", "env_get")
declare function env_get(key_ptr: usize, key_len: i32, value_ptr: usize, value_len: i32): i32;

/**
 * Get an environment variable value
 *
 * @param key - The environment variable name
 * @returns The value, or null if not found
 */
export function getEnv(key: string): string | null {
  const keyBytes = String.UTF8.encode(key);

  // Get value length
  const valueLen = env_get_len(changetype<usize>(keyBytes), keyBytes.byteLength);
  if (valueLen < 0) {
    return null;
  }

  // Allocate buffer and get value
  const valueBuffer = new ArrayBuffer(valueLen);
  const readLen = env_get(
    changetype<usize>(keyBytes),
    keyBytes.byteLength,
    changetype<usize>(valueBuffer),
    valueLen
  );

  if (readLen < 0) {
    return null;
  }

  return String.UTF8.decode(valueBuffer.slice(0, readLen));
}

/**
 * Check if an environment variable is set
 */
export function hasEnv(key: string): bool {
  const keyBytes = String.UTF8.encode(key);
  return env_get_len(changetype<usize>(keyBytes), keyBytes.byteLength) >= 0;
}
