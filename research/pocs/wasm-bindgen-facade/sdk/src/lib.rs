//! # pi-ext-sdk
//!
//! Fachada del SDK de extensiones Rust para Pi/Gentle Shell.
//!
//! Encapsula `wasm-bindgen` y `wasm-bindgen-futures` para que el
//! consumidor (la extensión Rust) **no** dependa de ellas directamente.
//! El consumidor solo depende de `pi-ext-sdk` y usa sus propios tipos.

use wasm_bindgen::prelude::*;
use wasm_bindgen_futures::JsFuture;
use js_sys::Promise;

// Re-exportación controlada de dependencias internas.
// El consumidor accede a #[wasm_bindgen] a través de pi_ext_sdk::wasm_bindgen
// sin declarar wasm-bindgen como su propia dependencia.
pub use wasm_bindgen;
pub use wasm_bindgen_futures;

/// Error propio del SDK. El consumidor nunca ve `JsValue` ni `wasm-bindgen`.
#[derive(Debug)]
pub struct SdkError(pub String);

impl std::fmt::Display for SdkError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "sdk error: {}", self.0)
    }
}

impl std::error::Error for SdkError {}

// wasm-bindgen necesita convertir el error a JsValue para exportar
// Result<String, SdkError> desde una función #[wasm_bindgen].
impl From<SdkError> for JsValue {
    fn from(e: SdkError) -> JsValue {
        JsValue::from_str(&e.0)
    }
}

/// Contexto de la extensión. Punto de entrada del consumidor.
#[wasm_bindgen]
pub struct PiContext;

#[wasm_bindgen]
impl PiContext {
    #[wasm_bindgen(constructor)]
    pub fn new() -> PiContext {
        PiContext
    }

    /// Llama al host de forma asíncrona.
    ///
    /// El host expone `__host.callHost(method, args)` que devuelve una Promise.
    /// Internamente usamos `wasm-bindgen-futures` (`JsFuture`) para convertirla
    /// en un `Future` de Rust y hacer `.await`, sin que el consumidor lo sepa.
    pub async fn call_host(&self, method: &str, args: &str) -> Result<String, SdkError> {
        let promise: Promise = raw_call_host(method, args);
        let result: JsValue = JsFuture::from(promise)
            .await
            .map_err(|e| SdkError(format!("host call failed: {:?}", e)))?;
        Ok(result.as_string().unwrap_or_default())
    }
}

/// Import del host. `wasm-bindgen` genera el import WASM `__host.callHost`.
/// El host debe proporcionar esta función (devuelve una Promise).
#[wasm_bindgen]
extern "C" {
    #[wasm_bindgen(js_namespace = __host, js_name = callHost)]
    fn raw_call_host(method: &str, args: &str) -> Promise;
}

// ---------------------------------------------------------------------------
// Módulo `consumer`: simula una extensión de usuario.
// Solo depende de `pi-ext-sdk` (tipos del SDK). No importa `wasm_bindgen`,
// `JsValue`, `JsFuture` ni `wasm_bindgen_futures` en su lógica de negocio.
// ---------------------------------------------------------------------------

pub mod consumer {
    use super::{PiContext, SdkError};

    /// Lógica de la extensión de usuario.
    /// Toda la lógica usa tipos del SDK; nunca tipos de wasm-bindgen.
    pub async fn run() -> Result<String, SdkError> {
        let ctx = PiContext::new();
        let result = ctx
            .call_host("echo", "hola desde el consumidor")
            .await?;
        Ok(format!("el consumidor recibió: {}", result))
    }
}

/// Punto de entrada exportado al host TypeScript.
/// Deleg en `consumer::run` (la extensión de usuario).
#[wasm_bindgen]
pub async fn run_consumer() -> Result<String, SdkError> {
    consumer::run().await
}
