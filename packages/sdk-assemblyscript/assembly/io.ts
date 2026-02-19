/**
 * Input/Output handling for func.blue functions
 */

// WASI imports for stdio
@external("wasi_snapshot_preview1", "fd_read")
declare function fd_read(fd: i32, iovs: i32, iovs_len: i32, nread: i32): i32;

@external("wasi_snapshot_preview1", "fd_write")
declare function fd_write(fd: i32, iovs: i32, iovs_len: i32, nwritten: i32): i32;

const STDIN: i32 = 0;
const STDOUT: i32 = 1;
const STDERR: i32 = 2;

/**
 * Read input from stdin
 */
export function readInput(): string {
  const chunks: Array<ArrayBuffer> = [];
  let totalLen = 0;

  // Read in chunks
  const bufferSize = 4096;
  const buffer = new ArrayBuffer(bufferSize);
  const iov = new ArrayBuffer(8);
  const iovView = new DataView(iov);
  const nreadBuf = new ArrayBuffer(4);

  while (true) {
    iovView.setUint32(0, changetype<usize>(buffer), true);
    iovView.setUint32(4, bufferSize, true);

    const result = fd_read(STDIN, changetype<usize>(iov), 1, changetype<usize>(nreadBuf));
    if (result != 0) break;

    const nread = load<u32>(changetype<usize>(nreadBuf));
    if (nread == 0) break;

    const chunk = new ArrayBuffer(nread);
    memory.copy(changetype<usize>(chunk), changetype<usize>(buffer), nread);
    chunks.push(chunk);
    totalLen += nread;
  }

  // Combine chunks into string
  if (totalLen == 0) return "";

  const combined = new ArrayBuffer(totalLen);
  let offset = 0;
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    memory.copy(changetype<usize>(combined) + offset, changetype<usize>(chunk), chunk.byteLength);
    offset += chunk.byteLength;
  }

  return String.UTF8.decode(combined);
}

/**
 * Write output to stdout
 */
export function writeOutput(output: string): void {
  const bytes = String.UTF8.encode(output);
  writeBytes(STDOUT, bytes);
}

/**
 * Write to stderr (for logging)
 */
export function writeError(message: string): void {
  const bytes = String.UTF8.encode(message + "\n");
  writeBytes(STDERR, bytes);
}

function writeBytes(fd: i32, bytes: ArrayBuffer): void {
  const iov = new ArrayBuffer(8);
  const iovView = new DataView(iov);
  const nwrittenBuf = new ArrayBuffer(4);

  iovView.setUint32(0, changetype<usize>(bytes), true);
  iovView.setUint32(4, bytes.byteLength, true);

  fd_write(fd, changetype<usize>(iov), 1, changetype<usize>(nwrittenBuf));
}
