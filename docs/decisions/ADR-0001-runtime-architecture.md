# ADR-0001 — Arquitectura de runtime: Core WebAssembly + Node.js / Bun

## Contexto

El proyecto `pi-ext-rs` permite ejecutar extensiones de Pi/Gentle Shell escritas en Rust, compiladas a WebAssembly, dentro del motor WASM integrado en Node.js o Bun.

## Problema

Seleccionar el runtime de ejecución para módulos WASM de extensiones Rust. Las opciones eran:

1. **Motor WASM integrado en Node.js / Bun** (`WebAssembly` API global)
2. **Wasmtime** (runtime WASM independiente)
3. **Wasmer** (runtime WASM independiente)

## Decisión

Utilizar el **motor WebAssembly integrado en Node.js / Bun** como runtime principal.

Target inicial: `wasm32-unknown-unknown`.

No se utilizará Wasmtime, Wasmer ni ningún otro runtime WASM embebido en el backend.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas |
|-------------|----------|-------------|
| Motor WASM integrado (Node/Bun) | Zero dependencias adicionales, mismo proceso que el host TS, integración natural con wasm-bindgen | Limitaciones del runtime específico (Node vs Bun) |
| Wasmtime | Aislamiento fuerte, control granular de recursos | Dependencia adicional, complejidad de integración con el host TS |
| Wasmer | API flexible, múltiples compiladores | Dependencia adicional, menor adoption en el ecosistema Node/TS |

## Justificación

- El host de extensiones es TypeScript (Pi/Gentle Shell). El motor WASM integrado permite comunicación directa con el host sin puentes adicionales.
- `wasm-bindgen` está diseñado para funcionar con el motor WASM del navegador/Node/Bun.
- Menor superficie de ataque (no hay runtime nativo adicional).

## Consecuencias

- Las extensiones Rust deben compilarse a `wasm32-unknown-unknown`.
- El host TypeScript es responsable de cargar, instanciar y proveer imports al módulo WASM.
- Las diferencias entre Node.js y Bun (Workers, APIs de sistema) deben documentarse y manejarse mediante abstracciones.
- Para aislamiento de extensiones no confiables, se usará Worker por extensión (ver ADR-0003).

## Evidencia

- POC Track A: `research/pocs/wasm-bindgen-facade/` funciona en Node.js v26.8.1 y Bun 1.5.0.

## Estado

`Aceptado`
