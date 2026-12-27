//! # pi-ext-sdk-worker
//!
//! SDK para el POC de aislamiento WASM en Worker (Track B).
//!
//! Proporciona:
//! - `run_consumer()`: operación normal que llama al host asíncronamente
//! - `infinite_loop()`: operación que se bloquea (para probar watchdog)

use wasm_bindgen::prelude::*;
use wasm_bindgen_futures::JsFuture;
use js_sys::Promise;

pub use wasm_bindgen;
pub use wasm_bindgen_futures;

#[derive(Debug)]
pub struct SdkError(pub String);

impl std::fmt::Display for SdkError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "sdk error: {}", self.0)
    }
}

impl std::error::Error for SdkError {}

impl From<SdkError> for JsValue {
    fn from(e: SdkError) -> JsValue {
        JsValue::from_str(&e.0)
    }
}

/// Contexto de la extensión.
#[wasm_bindgen]
pub struct PiContext;

#[wasm_bindgen]
impl PiContext {
    #[wasm_bindgen(constructor)]
    pub fn new() -> PiContext {
        PiContext
    }

    pub async fn call_host(&self, method: &str, args: &str) -> Result<String, SdkError> {
        let promise: Promise = raw_call_host(method, args);
        let result: JsValue = JsFuture::from(promise)
            .await
            .map_err(|e| SdkError(format!("host call failed: {:?}", e)))?;
        Ok(result.as_string().unwrap_or_default())
    }
}

#[wasm_bindgen]
extern "C" {
    #[wasm_bindgen(js_namespace = __host, js_name = callHost)]
    fn raw_call_host(method: &str, args: &str) -> Promise;
}

#[wasm_bindgen]
pub async fn run_consumer() -> Result<String, SdkError> {
    let ctx = PiContext::new();
    let result = ctx.call_host("echo", "hola desde el worker").await?;
    Ok(format!("consumidor en worker recibió: {}", result))
}

/// Operación que se bloquea indefinidamente.
/// Se usa para probar que el watchdog del host puede terminar el Worker.
#[wasm_bindgen]
pub fn infinite_loop() {
    loop {
        // Bucle infinito intencional
    }
}
