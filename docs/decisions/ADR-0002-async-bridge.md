# ADR-0002 — Puente asíncrono: wasm-bindgen + wasm-bindgen-futures encapsulados en el SDK

## Contexto

Las extensiones Rust necesitan realizar llamadas asíncronas al host TypeScript (ExtensionAPI de Pi) y recibir respuestas. El puente debe ser transparente para el desarrollador de extensiones.

## Problema

`wasm-bindgen` y `wasm-bindgen-futures` son detalles de implementación que no deberían filtrarse al consumidor de extensiones. El desarrollador de una extensión Rust no debe declarar ni importar estas dependencias.

## Decisión

Encapsular `wasm-bindgen` y `wasm-bindgen-futures` internamente en `pi-ext-sdk`.

El consumidor solo depende de `pi-ext-sdk` y usa tipos del SDK (`PiContext`, `SdkError`, etc.). El SDK se encarga de:

- Convertir Promises de JavaScript en Futures de Rust mediante `JsFuture`.
- Manejar el ciclo de vida asíncrono (cancelaciones, errores).
- Exponer funciones `#[wasm_bindgen]` como puntos de entrada al host.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas |
|-------------|----------|-------------|
| wasm-bindgen + wasm-bindgen-futures en el SDK (encapsulado) | Transparente para el consumidor, estándar del ecosistema Rust/WASM | El consumidor está en el mismo .wasm que el SDK (para POC); cross-crate requires config adicional |
| Consumidor declara wasm-bindgen directamente | Simple, sin encapsulación | Viola el requisito de transparencia; el consumidor ve `JsValue`, `JsFuture` |
| Puente JSON-RPC sobre stdin/stdout | Independiente del runtime | Añade serialización, más lento, no es el estándar wasm-bindgen |

## Justificación

- wasm-bindgen es el estándar de facto para Rust ↔ JavaScript vía WASM.
- wasm-bindgen-futures permite usar `async/.await` en Rust con Promises de JS.
- La encapsulación cumple el requisito arquitectónico de que el consumidor no conozca wasm-bindgen.

## Consecuencias

- El SDK es un crate `cdylib` compilado a `wasm32-unknown-unknown`.
- El host debe proporcionar `__host.callHost(method, args)` como import del WASM (devuelve Promise).
- El consumidor de extensiones no puede usar `wasm_bindgen` directamente en su `Cargo.toml` ni en su código.

## Evidencia

- POC Track A: `research/pocs/wasm-bindgen-facade/sdk/src/lib.rs` demuestra `call_host` usando `JsFuture` internamente, y el módulo `consumer` no importa wasm-bindgen.
- POC verificado en Node.js v26.8.1 y Bun 1.5.0.

## Estado

`Aceptado`
