//! Expose the same Rust command parser inside U Browser and the native MCP host.
//! The single-threaded WASM caller writes one JSON buffer, then copies the reply.
#![cfg(target_arch = "wasm32")]

mod commands;
use serde_json::{json, Value};
use std::cell::RefCell;

thread_local! {
    static INPUT: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
    static OUTPUT: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
}

#[no_mangle]
pub extern "C" fn prepare(n: usize) -> *mut u8 {
    if n == 0 || n > 256_000 {
        return std::ptr::null_mut();
    }
    INPUT.with_borrow_mut(|data| {
        data.resize(n, 0);
        data.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn compile_command() -> usize {
    let result = INPUT.with_borrow(|data| {
        serde_json::from_slice::<Value>(data)
            .map_err(|_| "Expected JSON")
            .and_then(|a| commands::local(&a))
            .unwrap_or_else(|e| json!({"error":e}))
    });
    OUTPUT.with_borrow_mut(|out| {
        out.clear();
        if serde_json::to_writer(&mut *out, &result).is_err() {
            return 0;
        }
        out.len()
    })
}

#[no_mangle]
pub extern "C" fn command_result() -> *const u8 {
    OUTPUT.with_borrow(|data| data.as_ptr())
}
