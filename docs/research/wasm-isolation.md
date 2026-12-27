# Investigación: Aislamiento WASM en Worker (Track B)

## Estado

`PASS` — POC verificable en Node.js y Bun.

## Resumen

Se ha demostrado que es posible construir una frontera de ejecución fiable para extensiones WASM basada en **un Worker por extensión**, con:

- Comunicación bidireccional WASM↔Host vía MessagePort
- Watchdog en el hilo principal que detecta y termina extensiones bloqueadas
- Terminación forzada que no afecta al hilo principal ni a otros Workers
- Recuperación del host (creación de un nuevo Worker tras terminación)

## POC

Ubicación: `research/pocs/wasm-worker-isolation/`

Estructura:

```
research/pocs/wasm-worker-isolation/
├── sdk/
│   ├── Cargo.toml          (wasm-bindgen, wasm-bindgen-futures, js-sys)
│   └── src/lib.rs          (PiContext.call_host, run_consumer, infinite_loop)
└── host/
    ├── package.json
    └── src/
        ├── index.ts        (host principal: Worker, watchdog, recuperación)
        ├── worker.js       (Worker thread: instancia WASM, __host.callHost)
        ├── sdk_bg.js       (bindings JS generados por wasm-bindgen)
        ├── sdk_bg_bg.wasm  (módulo WASM compilado)
        ├── sdk_bg.d.ts     (tipos TS)
        └── sdk_bg_bg.wasm.d.ts
```

## Scenarios verificados

| Escenario | Resultado | Node.js | Bun |
|-----------|-----------|---------|-----|
| Operación normal (`run_consumer`) | WASM ejecuta, recibe respuesta del host | PASS | PASS |
| Future asíncrono | `JsFuture` convierte Promise del host en Future de Rust | PASS | PASS |
| Worker bloqueado (bucle infinito) | Hilo principal sigue operativo | PASS | PASS |
| Watchdog detecta bloqueo | `worker.terminate()` tras 3000ms | PASS | PASS |
| Terminación forzada | Worker finaliza, no bloquea el event loop | PASS | PASS |
| Operaciones pendientes | Se rechazan al terminar el Worker | PASS | PASS |
| Otros Workers | Continúan funcionando | PASS | PASS |
| Reinicialización | Nuevo Worker creado tras terminación | PASS | PASS |
| Import no permitido | No aplica en este POC (sin imports del sistema) | N/A | N/A |

## Arquitectura

```
PI / GENTLE SHELL (hilo principal)
       |
       v
Host principal (index.ts)
       |
       | crea Worker por extensión
       v
   ┌─────────────┐   ┌─────────────┐   ┌─────────────┐
   │ Worker-1    │   │ Worker-2    │   │ Worker-N    │
   │ (ext 1)     │   │ (ext 2)     │   │ (ext N)     │
   │             │   │             │   │             │
   │ WASM Module │   │ WASM Module │   │ WASM Module │
   │ (no confiable)│ │ (no confiable)│ │ (no confiable)│
   └─────────────┘   └─────────────┘   └─────────────┘
       |                   |                   |
       | __host.callHost   |                   |
       | (MessagePort)     |                   |
       v                   v                   v
Host responde a cada Worker vía postMessage
```

## Comunicación bidireccional WASM↔Host

1. El host define `globalThis.__host.callHost(method, args)` → `Promise<string>`
2. En el Worker, `__host.callHost` envía un mensaje por `parentPort.postMessage({type: "callHost", id, method, args})`
3. El host principal escucha mensajes `callHost` y responde con `worker.postMessage({type: "callHostResponse", id, result})`
4. El Worker resuelve la Promise correspondiente al `id`

Este patrón permite que el WASM (vía wasm-bindgen + JsFuture) haga llamadas asíncronas al host sin tener referencias directas a objetos internos.

## Watchdog y terminación forzada

- El watchdog corre en el hilo principal (`setTimeout`)
- Si el Worker no responde antes del timeout, se llama `worker.terminate()`
- `worker.terminate()` detiene el hilo del Worker incluso si el módulo WASM está en un bucle infinito síncrono
- El event loop principal no se bloquea
- Después de la terminación, se puede crear un nuevo Worker para la misma extensión

## Diferencias Node.js vs Bun

| Aspecto | Node.js v26.8.1 | Bun 1.5.0 |
|---------|-----------------|-----------|
| Worker API | `worker_threads` (`new Worker`, `workerData`, `parentPort`, `on('message')`) | API compatible con worker_threads (`new Worker`, `data`, `parentPort`, `onmessage`) |
| `worker.terminate()` | Sí | Sí |
| `initSync` con ArrayBuffer | Sí | Sí |
| `JsFuture` (wasm-bindgen-futures) | Sí | Sí |
| Evento `exit` tras `terminate()` | Sí (dispara evento) | No confiable (usar Promise.race) |
| Top-level await en worker | Sí | Sí |

## Limitaciones

1. El POC usa un solo crate (SDK + consumer integrado). Un consumidor en crate separado requiere configuración adicional de wasm-bindgen cross-crate.
2. `initSync` muestra advertencia de parámetros deprecados (no bloqueante).
3. El Worker tiene acceso a `globalThis` y APIs de plataforma web estándar, pero no a `process`, `fs`, ni APIs de Node directamente (salvo lo que el host exponga vía `__host.callHost`).
4. No se probaron límites de memoria lineal WASM en este POC.

## Conclusión técnica

El modelo Worker por extensión es viable para aislar extensiones WASM. El watchdog puede detectar y terminar extensiones bloqueadas sin afectar al hilo principal ni a otras extensiones. La comunicación bidireccional vía MessagePort es fiable en ambos runtimes.

## Recomendación para `pi-ext-rs-sdk`

- Usar Worker por extensión para aislamiento
- El host debe proporcionar `__host.callHost` como el único canal WASM→host
- Implementar watchdog con timeout configurable por categoría de operación
- Permitir recrear Workers tras terminación forzada
