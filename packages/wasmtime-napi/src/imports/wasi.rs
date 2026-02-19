//! WASI imports implementation

use wasmtime::{Caller, Trap};

use super::HostState;

/// WASI error codes
const WASI_ERRNO_SUCCESS: i32 = 0;
const WASI_ERRNO_BADF: i32 = 8;
const WASI_ERRNO_INVAL: i32 = 28;
const WASI_ERRNO_NOSYS: i32 = 52;

/// File descriptor numbers
const FD_STDIN: i32 = 0;
const FD_STDOUT: i32 = 1;
const FD_STDERR: i32 = 2;

/// Read from a file descriptor
pub fn fd_read(
    mut caller: Caller<'_, HostState>,
    fd: i32,
    iovs_ptr: i32,
    iovs_len: i32,
    nread_ptr: i32,
) -> i32 {
    if fd != FD_STDIN {
        return WASI_ERRNO_BADF;
    }

    let memory = match caller.get_export("memory") {
        Some(wasmtime::Extern::Memory(mem)) => mem,
        _ => return WASI_ERRNO_INVAL,
    };

    let mut total_read = 0u32;
    let data = memory.data_mut(&mut caller);

    for i in 0..iovs_len {
        let iov_offset = (iovs_ptr + i * 8) as usize;
        if iov_offset + 8 > data.len() {
            return WASI_ERRNO_INVAL;
        }

        let buf_ptr = u32::from_le_bytes(data[iov_offset..iov_offset + 4].try_into().unwrap()) as usize;
        let buf_len = u32::from_le_bytes(data[iov_offset + 4..iov_offset + 8].try_into().unwrap()) as usize;

        if buf_ptr + buf_len > data.len() {
            return WASI_ERRNO_INVAL;
        }

        // Read from stdin buffer
        let state = caller.data();
        let stdin_remaining = state.stdin_buffer.len() - state.stdin_pos;
        let to_read = buf_len.min(stdin_remaining);

        if to_read > 0 {
            let state = caller.data_mut();
            let start = state.stdin_pos;
            let end = start + to_read;
            let data = memory.data_mut(&mut caller);
            data[buf_ptr..buf_ptr + to_read].copy_from_slice(&caller.data().stdin_buffer[start..end]);
            caller.data_mut().stdin_pos = end;
            total_read += to_read as u32;
        }
    }

    // Write number of bytes read
    let nread_offset = nread_ptr as usize;
    let data = memory.data_mut(&mut caller);
    if nread_offset + 4 <= data.len() {
        data[nread_offset..nread_offset + 4].copy_from_slice(&total_read.to_le_bytes());
    }

    WASI_ERRNO_SUCCESS
}

/// Write to a file descriptor
pub fn fd_write(
    mut caller: Caller<'_, HostState>,
    fd: i32,
    iovs_ptr: i32,
    iovs_len: i32,
    nwritten_ptr: i32,
) -> i32 {
    if fd != FD_STDOUT && fd != FD_STDERR {
        return WASI_ERRNO_BADF;
    }

    let memory = match caller.get_export("memory") {
        Some(wasmtime::Extern::Memory(mem)) => mem,
        _ => return WASI_ERRNO_INVAL,
    };

    let mut total_written = 0u32;

    for i in 0..iovs_len {
        let iov_offset = (iovs_ptr + i * 8) as usize;
        let data = memory.data(&caller);
        if iov_offset + 8 > data.len() {
            return WASI_ERRNO_INVAL;
        }

        let buf_ptr = u32::from_le_bytes(data[iov_offset..iov_offset + 4].try_into().unwrap()) as usize;
        let buf_len = u32::from_le_bytes(data[iov_offset + 4..iov_offset + 8].try_into().unwrap()) as usize;

        if buf_ptr + buf_len > data.len() {
            return WASI_ERRNO_INVAL;
        }

        let bytes = &data[buf_ptr..buf_ptr + buf_len];

        if fd == FD_STDOUT {
            caller.data_mut().stdout_buffer.extend_from_slice(bytes);
        } else {
            // stderr - accumulate lines
            let text = String::from_utf8_lossy(bytes);
            for ch in text.chars() {
                if ch == '\n' {
                    let line = std::mem::take(&mut caller.data_mut().stderr_current);
                    caller.data_mut().stderr_lines.push(line);
                } else {
                    caller.data_mut().stderr_current.push(ch);
                }
            }
        }

        total_written += buf_len as u32;
    }

    // Write number of bytes written
    let nwritten_offset = nwritten_ptr as usize;
    let data = memory.data_mut(&mut caller);
    if nwritten_offset + 4 <= data.len() {
        data[nwritten_offset..nwritten_offset + 4].copy_from_slice(&total_written.to_le_bytes());
    }

    WASI_ERRNO_SUCCESS
}

/// Close a file descriptor
pub fn fd_close(_caller: Caller<'_, HostState>, _fd: i32) -> i32 {
    WASI_ERRNO_SUCCESS
}

/// Get file descriptor stats
pub fn fd_fdstat_get(mut caller: Caller<'_, HostState>, fd: i32, stat_ptr: i32) -> i32 {
    if fd != FD_STDIN && fd != FD_STDOUT && fd != FD_STDERR {
        return WASI_ERRNO_BADF;
    }

    let memory = match caller.get_export("memory") {
        Some(wasmtime::Extern::Memory(mem)) => mem,
        _ => return WASI_ERRNO_INVAL,
    };

    let stat_offset = stat_ptr as usize;
    let data = memory.data_mut(&mut caller);
    if stat_offset + 24 > data.len() {
        return WASI_ERRNO_INVAL;
    }

    // Fill in fdstat structure
    // fs_filetype: character device (2)
    data[stat_offset] = 2;
    // fs_flags: 0
    data[stat_offset + 2..stat_offset + 4].copy_from_slice(&0u16.to_le_bytes());
    // fs_rights_base and fs_rights_inheriting: all rights
    data[stat_offset + 8..stat_offset + 16].copy_from_slice(&u64::MAX.to_le_bytes());
    data[stat_offset + 16..stat_offset + 24].copy_from_slice(&u64::MAX.to_le_bytes());

    WASI_ERRNO_SUCCESS
}

/// Seek in a file
pub fn fd_seek(
    _caller: Caller<'_, HostState>,
    _fd: i32,
    _offset: i64,
    _whence: i32,
    _newoffset_ptr: i32,
) -> i32 {
    WASI_ERRNO_NOSYS
}

/// Get prestat
pub fn fd_prestat_get(_caller: Caller<'_, HostState>, _fd: i32, _prestat_ptr: i32) -> i32 {
    WASI_ERRNO_BADF
}

/// Get prestat dir name
pub fn fd_prestat_dir_name(
    _caller: Caller<'_, HostState>,
    _fd: i32,
    _path_ptr: i32,
    _path_len: i32,
) -> i32 {
    WASI_ERRNO_BADF
}

/// Get environment variable count and sizes
pub fn environ_sizes_get(
    mut caller: Caller<'_, HostState>,
    count_ptr: i32,
    size_ptr: i32,
) -> i32 {
    let memory = match caller.get_export("memory") {
        Some(wasmtime::Extern::Memory(mem)) => mem,
        _ => return WASI_ERRNO_INVAL,
    };

    let env_count = caller.data().env_vars.len() as u32;
    let env_size: u32 = caller
        .data()
        .env_vars
        .iter()
        .map(|(k, v)| (k.len() + 1 + v.len() + 1) as u32)
        .sum();

    let data = memory.data_mut(&mut caller);
    let count_offset = count_ptr as usize;
    let size_offset = size_ptr as usize;

    if count_offset + 4 <= data.len() {
        data[count_offset..count_offset + 4].copy_from_slice(&env_count.to_le_bytes());
    }
    if size_offset + 4 <= data.len() {
        data[size_offset..size_offset + 4].copy_from_slice(&env_size.to_le_bytes());
    }

    WASI_ERRNO_SUCCESS
}

/// Get environment variables
pub fn environ_get(
    mut caller: Caller<'_, HostState>,
    environ_ptr: i32,
    environ_buf_ptr: i32,
) -> i32 {
    let memory = match caller.get_export("memory") {
        Some(wasmtime::Extern::Memory(mem)) => mem,
        _ => return WASI_ERRNO_INVAL,
    };

    let env_vars: Vec<(String, String)> = caller.data().env_vars.clone().into_iter().collect();

    let mut buf_offset = environ_buf_ptr as usize;
    let mut ptr_offset = environ_ptr as usize;

    for (key, value) in env_vars {
        let env_str = format!("{}={}\0", key, value);
        let data = memory.data_mut(&mut caller);

        // Write pointer to env string
        if ptr_offset + 4 <= data.len() {
            data[ptr_offset..ptr_offset + 4].copy_from_slice(&(buf_offset as u32).to_le_bytes());
        }
        ptr_offset += 4;

        // Write env string
        let bytes = env_str.as_bytes();
        if buf_offset + bytes.len() <= data.len() {
            data[buf_offset..buf_offset + bytes.len()].copy_from_slice(bytes);
        }
        buf_offset += bytes.len();
    }

    WASI_ERRNO_SUCCESS
}

/// Get argument count and sizes
pub fn args_sizes_get(mut caller: Caller<'_, HostState>, count_ptr: i32, size_ptr: i32) -> i32 {
    let memory = match caller.get_export("memory") {
        Some(wasmtime::Extern::Memory(mem)) => mem,
        _ => return WASI_ERRNO_INVAL,
    };

    // No arguments
    let data = memory.data_mut(&mut caller);
    let count_offset = count_ptr as usize;
    let size_offset = size_ptr as usize;

    if count_offset + 4 <= data.len() {
        data[count_offset..count_offset + 4].copy_from_slice(&0u32.to_le_bytes());
    }
    if size_offset + 4 <= data.len() {
        data[size_offset..size_offset + 4].copy_from_slice(&0u32.to_le_bytes());
    }

    WASI_ERRNO_SUCCESS
}

/// Get arguments
pub fn args_get(
    _caller: Caller<'_, HostState>,
    _argv_ptr: i32,
    _argv_buf_ptr: i32,
) -> i32 {
    WASI_ERRNO_SUCCESS
}

/// Get clock time
pub fn clock_time_get(
    mut caller: Caller<'_, HostState>,
    clock_id: i32,
    _precision: i64,
    time_ptr: i32,
) -> Result<i32, Trap> {
    // Check if nondeterministic is allowed
    if !caller.data().is_nondeterministic_allowed() {
        return Err(Trap::new("clock_time_get: nondeterministic operations not allowed"));
    }

    let memory = match caller.get_export("memory") {
        Some(wasmtime::Extern::Memory(mem)) => mem,
        _ => return Ok(WASI_ERRNO_INVAL),
    };

    let time = match clock_id {
        0 => {
            // CLOCK_REALTIME
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_nanos() as i64)
                .unwrap_or(0)
        }
        1 => {
            // CLOCK_MONOTONIC
            std::time::Instant::now().elapsed().as_nanos() as i64
        }
        _ => return Ok(WASI_ERRNO_INVAL),
    };

    let data = memory.data_mut(&mut caller);
    let time_offset = time_ptr as usize;
    if time_offset + 8 <= data.len() {
        data[time_offset..time_offset + 8].copy_from_slice(&time.to_le_bytes());
    }

    Ok(WASI_ERRNO_SUCCESS)
}

/// Get random bytes
pub fn random_get(
    mut caller: Caller<'_, HostState>,
    buf_ptr: i32,
    buf_len: i32,
) -> Result<i32, Trap> {
    // Check if nondeterministic is allowed
    if !caller.data().is_nondeterministic_allowed() {
        return Err(Trap::new("random_get: nondeterministic operations not allowed"));
    }

    let memory = match caller.get_export("memory") {
        Some(wasmtime::Extern::Memory(mem)) => mem,
        _ => return Ok(WASI_ERRNO_INVAL),
    };

    use std::time::{SystemTime, UNIX_EPOCH};
    let seed = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_nanos() as u64;

    let data = memory.data_mut(&mut caller);
    let buf_offset = buf_ptr as usize;
    let len = buf_len as usize;

    if buf_offset + len <= data.len() {
        // Simple PRNG for random bytes
        let mut state = seed;
        for i in 0..len {
            state = state.wrapping_mul(6364136223846793005).wrapping_add(1);
            data[buf_offset + i] = (state >> 33) as u8;
        }
    }

    Ok(WASI_ERRNO_SUCCESS)
}

/// Exit the process
pub fn proc_exit(_caller: Caller<'_, HostState>, code: i32) -> Result<(), Trap> {
    if code == 0 {
        Ok(())
    } else {
        Err(Trap::new(format!("process exited with code {}", code)))
    }
}

/// Yield the scheduler
pub fn sched_yield(_caller: Caller<'_, HostState>) -> i32 {
    WASI_ERRNO_SUCCESS
}
