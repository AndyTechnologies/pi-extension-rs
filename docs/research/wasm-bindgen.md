# Investigación: wasm-bindgen y abstracción del SDK (Track A)

## Estado

`PASS` — POC verificable en Node.js y Bun.

## Resumen

Se ha demostrado que `wasm-bindgen` y `wasm-bindgen-futures` pueden quedar **completamente encapsulados** dentro del SDK de extensiones Rust (`pi-ext-sdk`), de modo que el desarrollador de extensiones (el consumidor) **no** declare, importe ni utilice directamente `wasm_bindgen`, `JsValue`, `JsFuture`, `wasm_bindgen_futures` ni `spawn_local`.

El consumidor depende únicamente de `pi-ext-sdk` y usa sus propios tipos (`PiContext`, `SdkError`).

## POC

Ubicación: `research/pocs/wasm-bindgen-facade/`

Estructura:

```
research/pocs/wasm-bindgen-facade/
├── sdk/
│   ├── Cargo.toml          (depende de wasm-bindgen, wasm-bindgen-futures, js-sys)
│   └── src/lib.rs          (SDK + módulo consumer integrado)
└── host/
    ├── package.json        (type: module)
    └── src/
        ├── index.ts        (host: define __host.callHost, carga .wasm, llama run_consumer)
        ├── sdk_bg.js       (bindings JS generados por wasm-bindgen)
        ├── sdk_bg_bg.wasm  (módulo WASM compilado)
        ├── sdk_bg.d.ts     (tipos TS generados)
        └── sdk_bg_bg.wasm.d.ts
```

### Qué hace el POC

1. El SDK define `PiContext` con un método async `call_host(method, args)`.
2. Internamente, `call_host` usa `wasm-bindgen-futures` (`JsFuture`) para convertir la Promise que devuelve `__host.callHost` (expuesto por el host TypeScript) en un `Future` de Rust y hacer `.await`.
3. El módulo `consumer` (simula una extensión de usuario) llama a `ctx.call_host(...)` y recibe un `String` tipado.
4. `run_consumer()` es la función exportada al host.
5. El host define `__host.callHost` (devuelve una Promise), compila el `.wasm`, inicializa wasm-bindgen e invoca `run_consumer()`.

### Archivos generados por wasm-bindgen

| Archivo | ¿En paquete final? | Propósito |
|---------|-------------------|-----------|
| `sdk_bg.js` | Sí | Bootstrap JS de wasm-bindgen: inicialización, imports/exports, gestión de strings, closures, memoria. Código de confianza generado por nuestra herramienta de compilación. |
| `sdk_bg_bg.wasm` | Sí | Módulo WebAssembly compilado. Componente no confiable ejecutado dentro del Worker. |
| `sdk_bg.d.ts` | Opcional | Tipos TypeScript para el consumidor del host. |
| `sdk_bg_bg.wasm.d.ts` | Opcional | Tipos TS para el módulo wasm. |

Solo `sdk_bg.js` y `sdk_bg_bg.wasm` son estrictamente necesarios en el paquete desplegable.

## Versiones utilizadas

| Herramienta | Versión |
|-------------|---------|
| rustc / cargo | 1.100.1 |
| wasm-bindgen CLI | 0.2.131 |
| wasm-bindgen crate | 0.2.131 |
| wasm-bindgen-futures crate | 0.4.81 |
| js-sys crate | 0.3.108 |
| Node.js | v26.8.1 |
| Bun | 1.5.0 |
| Target | wasm32-unknown-unknown |

## Análisis del código JavaScript generado

El archivo `sdk_bg.js` (aprox. 20 KB) fue inspeccionado. Hallazgos de seguridad:

- **No usa `eval` ni `new Function()`**: no hay ejecución de código dinámico arbitrario.
- **No accede a `process`, `fs`, `require` ni APIs de Node**: el código generado es puramente Web + WebAssembly.
- **Accesos globales de solo lectura**: `globalThis`, `self`, `window`, `global` (solo para detectar el entorno, no para ejecutar).
- **Usa `FinalizationRegistry`, `queueMicrotask`, `Promise`, `TextEncoder`/`TextDecoder`**: APIs estándar de la plataforma web.
- **Import del host**: `__host.callHost` es el único punto de entrada desde el WASM al host. Debe ser proporcionado explícitamente por el host (inyectado como `globalThis.__host` antes de la inicialización).
- **Memoria lineal**: accede a `wasm.memory.buffer` para lectura/escritura de strings y datos.

### Implicación para el modelo de seguridad

El código JS generado por wasm-bindgen es parte de la **superficie de confianza**. No introduce ejecución de código arbitrario ni acceso al filesystem. El módulo WASM (no confiable) solo puede comunicarse con el host a través de `__host.callHost` y recibir llamadas de `run_consumer`.

Conclusión: podemos usar exclusivamente el código de bootstrap generado y controlado por nuestra herramienta de compilación, manteniendo el artefacto `.wasm` como componente no confiable.

## Compatibilidad Node.js vs Bun

| Caso | Node.js v26.8.1 | Bun 1.5.0 |
|------|-----------------|-----------|
| Carga de .wasm desde filesystem | OK (`fs.readFileSync` + `WebAssembly.compile`) | OK |
| `initSync` con ArrayBuffer | OK | OK |
| `__host.callHost` devuelve Promise | OK | OK |
| `JsFuture` (wasm-bindgen-futures) | OK | OK |
| `run_consumer()` async export | OK | OK |
| Advertencia `initSync` deprecated | Sí (informational) | Sí (informational) |

El POC funciona idénticamente en ambos runtimes sin cambios de código.

## Limitaciones

1. El POC integra el módulo `consumer` dentro del mismo crate que el SDK (un solo `.wasm`). Para un consumidor en un crate separado, sería necesario configurar cross-crate wasm imports de wasm-bindgen (más complejo, fuera del alcance de este POC).
2. `initSync` muestra una advertencia de parámetros deprecados (no bloqueante).
3. El host debe inyectar `globalThis.__host` antes de inicializar wasm-bindgen.

## Conclusión técnica

Se ha demostrado que `wasm-bindgen` y `wasm-bindgen-futures` pueden encapsularse completamente en el SDK. El consumidor de extensiones Rust no tiene dependencia directa de wasm-bindgen. El POC compila y ejecuta correctamente en Node.js y Bun.

## Recomendación de integración con `pi-ext-rs-sdk`

- Mantener `wasm-bindgen` y `wasm-bindgen-futures` como dependencias internas (no expuestas) de `pi-ext-sdk`.
- Re-exportar `wasm_bindgen` y `wasm_bindgen-futures` de forma controlada desde el SDK para uso interno.
- El punto de entrada de una extensión (`#[wasm_bindgen] pub async fn run(...)`) lives en el SDK o se expone a través de él.
- El host TypeScript debe proporcionar `__host.callHost` (o similar) como el único canal de comunicación WASM → host.
