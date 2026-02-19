//! Procedural macros for func.blue SDK

use proc_macro::TokenStream;
use quote::quote;
use syn::{parse_macro_input, ItemFn};

/// Mark a function as the entry point for a func.blue function.
///
/// The function should take an `Input` and return an `Output`.
///
/// # Example
///
/// ```rust,ignore
/// use blue_func_sdk::{Input, Output};
///
/// #[blue_func_sdk::main]
/// fn handler(input: Input) -> Output {
///     Output::text("Hello, World!")
/// }
/// ```
#[proc_macro_attribute]
pub fn main(_attr: TokenStream, item: TokenStream) -> TokenStream {
    let input_fn = parse_macro_input!(item as ItemFn);
    let fn_name = &input_fn.sig.ident;
    let fn_block = &input_fn.block;
    let fn_inputs = &input_fn.sig.inputs;
    let fn_output = &input_fn.sig.output;

    let expanded = quote! {
        fn #fn_name(#fn_inputs) #fn_output #fn_block

        #[no_mangle]
        pub extern "C" fn _start() {
            // Read input from stdin
            let input = match blue_func_sdk::Input::read() {
                Ok(input) => input,
                Err(e) => {
                    eprintln!("Failed to read input: {}", e);
                    return;
                }
            };

            // Call the handler
            let output = #fn_name(input);

            // Write output to stdout
            if let Err(e) = output.write() {
                eprintln!("Failed to write output: {}", e);
            }
        }
    };

    TokenStream::from(expanded)
}
