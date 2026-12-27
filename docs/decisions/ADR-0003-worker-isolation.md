# ADR-0003 — Aislamiento de extensiones WASM en Workers

## Contexto

Las extensiones Rust compiladas a WASM se ejecutan dentro del motor WebAssembly integrado en Node.js / Bun. Un módulo WASM malicioso o defectuoso podría bloquear el event loop principal (bucle infinito síncrono) o consumir recursos excesivos.

## Problema

Seleccionar un modelo de aislamiento que permita:
1. Ejecutar extensiones WASM sin bloquear el hilo principal
2. Detectar y terminar extensiones bloqueadas
3. Evitar que la terminación de una extensión afecte a otras
4. Recuperar el host tras una terminación forzada

## Decisión

Utilizar **un Worker independiente por extensión** (Web Worker en Node.js / Bun), con watchdog en el hilo principal que puede terminar forzadamente un Worker bloqueado.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas |
|-------------|----------|-------------|
| Worker por extensión (seleccionado) | Aislamiento de hilo, terminación forzada, event loop principal no afectado | Overhead de crear Workers, comunicación vía mensajes |
| Múltiples extensiones en un mismo Worker | Menor overhead | Una extensión bloqueada afecta a todas las del Worker |
| Wasmtime / Wasmer (runtime independiente) | Aislamiento fuerte de sistema | Dependencia adicional, complejidad de integración con host TS |
| Proceso separado por extensión | Máximo aislamiento | Overhead alto, comunicación más compleja |

## Justificación

- Worker por extensión ofrece aislamiento suficiente (hilo separado, terminación forzada) sin el overhead de procesos independientes.
- `worker.terminate()` detiene el hilo incluso si el WASM está en bucle infinito síncrono.
- El event loop principal nunca se bloquea.
- Node.js y Bun ambos soportan Workers con API similar.

## Consecuencias

- La comunicación WASM↔Host pasa por mensajes (no llamadas directas).
- El host debe proporcionar `__host.callHost` como el único canal de entrada desde el WASM.
- Overhead de memoria por cada Worker adicional.
- Timeouts del watchdog deben ser configurables por categoría de operación.

## Evidencia

- POC Track B: `research/pocs/wasm-worker-isolation/` verificado en Node.js v26.8.1 y Bun 1.5.0.
- Todos los escenarios (operación normal, bucle infinito, watchdog, terminación, recuperación) pasan en ambos runtimes.

## Estado

`Aceptado`
