/**
 * ATProto operations for func.blue functions
 */

// Host imports
@external("blue_func", "atproto_resolve_handle")
declare function atproto_resolve_handle(
  handle_ptr: usize,
  handle_len: i32,
  did_ptr: usize,
  did_len: i32
): i32;

@external("blue_func", "atproto_verify_signature")
declare function atproto_verify_signature(
  did_ptr: usize,
  did_len: i32,
  data_ptr: usize,
  data_len: i32,
  sig_ptr: usize,
  sig_len: i32
): i32;

@external("blue_func", "atproto_create_record")
declare function atproto_create_record(
  collection_ptr: usize,
  collection_len: i32,
  record_ptr: usize,
  record_len: i32,
  uri_ptr: usize,
  uri_len: i32
): i32;

const MAX_DID_SIZE: i32 = 2048;
const MAX_URI_SIZE: i32 = 2048;

/**
 * Resolve an ATProto handle to a DID
 */
export function resolveHandle(handle: string): string | null {
  const handleBytes = String.UTF8.encode(handle);
  const didBuffer = new ArrayBuffer(MAX_DID_SIZE);

  const readLen = atproto_resolve_handle(
    changetype<usize>(handleBytes),
    handleBytes.byteLength,
    changetype<usize>(didBuffer),
    MAX_DID_SIZE
  );

  if (readLen < 0) {
    return null;
  }

  return String.UTF8.decode(didBuffer.slice(0, readLen));
}

/**
 * Verify a signature
 */
export function verifySignature(did: string, data: ArrayBuffer, signature: ArrayBuffer): bool {
  const didBytes = String.UTF8.encode(did);

  const result = atproto_verify_signature(
    changetype<usize>(didBytes),
    didBytes.byteLength,
    changetype<usize>(data),
    data.byteLength,
    changetype<usize>(signature),
    signature.byteLength
  );

  return result > 0;
}

/**
 * Create a record in the user's repository
 */
export function createRecord(collection: string, record: string): string | null {
  const collectionBytes = String.UTF8.encode(collection);
  const recordBytes = String.UTF8.encode(record);
  const uriBuffer = new ArrayBuffer(MAX_URI_SIZE);

  const readLen = atproto_create_record(
    changetype<usize>(collectionBytes),
    collectionBytes.byteLength,
    changetype<usize>(recordBytes),
    recordBytes.byteLength,
    changetype<usize>(uriBuffer),
    MAX_URI_SIZE
  );

  if (readLen < 0) {
    return null;
  }

  return String.UTF8.decode(uriBuffer.slice(0, readLen));
}

/**
 * Create a record with a typed value
 */
export function createRecordJson<T>(collection: string, record: T): string | null {
  return createRecord(collection, JSON.stringify(record));
}
