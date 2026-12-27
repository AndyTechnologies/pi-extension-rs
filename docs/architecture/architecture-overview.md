# Arquitectura general — pi-ext-rs (ODD-00)

## Visión de alto nivel

`pi-ext-rs` es una capa de compatibilidad para desarrollar extensiones de Pi/Gentle Shell en Rust, compiladas a WebAssembly Core y ejecutadas mediante el motor WebAssembly integrado en Node.js / Bun.

Los componentes principales son:

```
┌─────────────────────────────────────────────────────────────┐
│                    Pi / Gentle Shell                        │
│                         (Host)                              │
└─────────────────────────────────────────────────────────────┘
                               │
                               │ ExtensionAPI (TypeScript)
                               ▼
┌─────────────────────────────────────────────────────────────┐
│              TypeScript Extension Host                      │
│  • __host.callHost(method, args) → Promise                  │
│  • Carga e instancia el módulo WASM                         │
│  • Watchdog por extensión                                   │
│  • Un Worker por extensión (aislamiento)                    │
└─────────────────────────────────────────────────────────────┘
                               │
                               │ wasm-bindgen ABI (por Worker)
                               ▼
   ┌─────────────────────────────────────────────────────────┐
   │              Worker-1: pi-ext-sdk (WASM)                │
   │  • wasm-bindgen + wasm-bindgen-futures (encapsulados)  │
   │  • PiContext.call_host() → Future → await               │
   │  • run_consumer() (punto de entrada de la extensión)    │
   └─────────────────────────────────────────────────────────┘
   ┌─────────────────────────────────────────────────────────┐
   │              Worker-2: pi-ext-sdk (WASM)                │
   └─────────────────────────────────────────────────────────┘
   ┌─────────────────────────────────────────────────────────┐
   │              Worker-N: pi-ext-sdk (WASM)                │
   └─────────────────────────────────────────────────────────┘
```

## Límites entre componentes

| Frontera | Tecnología | Dirección |
|----------|-----------|-----------|
| Host TS ↔ Worker (WASM) | wasm-bindgen + MessagePort | Bidireccional |
| Rust Futures ↔ JS Promises | wasm-bindgen-futures (`JsFuture`) | Bidireccional |
| Extensión ↔ Host | `__host.callHost` / `run_consumer` | Bidireccional |
| Watchdog ↔ Worker | `worker.terminate()` | Unidireccional |

## Decisiones clave (ADRs)

| ADR | Título | Estado |
|-----|--------|--------|
| ADR-0001 | Arquitectura de runtime: Core WASM + Node.js / Bun | Aceptado |
| ADR-0002 | Puente asíncrono: wasm-bindgen + wasm-bindgen-futures encapsulados | Aceptado |
| ADR-0003 | Aislamiento de extensiones WASM en Workers | Aceptado |

## Estado actual (ODD-00)

- ✅ Track A: wasm-bindgen SDK abstraction — PASS
- ✅ Track B: Worker isolation, watchdog, terminación forzada — PASS

### Track A (completado)
- wasm-bindgen y wasm-bindgen-futures encapsulados en `pi-ext-sdk`
- Consumidor sin dependencia directa de wasm-bindgen
- POC verificable en Node.js v26.8.1 y Bun 1.5.0
- Documentación: `docs/research/wasm-bindgen.md`
- ADRs: `docs/decisions/ADR-0001`, `docs/decisions/ADR-0002`

### Track B (completado)
- Worker por extensión con comunicación bidireccional vía MessagePort
- Watchdog en hilo principal que detecta y termina Workers bloqueados
- Terminación forzada no afecta al hilo principal ni a otros Workers
- Recuperación: nuevo Worker creado tras terminación
- POC verificable en Node.js v26.8.1 y Bun 1.5.0
- Documentación: `docs/research/wasm-isolation.md`
- ADR: `docs/decisions/ADR-0003`

## Pendiente para ODD-00

- Track C: Inventario de ExtensionAPI de Pi
- Track D: UI declarativa TUI/GPUI
- Track E: Protocolo y contrato semántico (ADR-0005)
- Track F: SettingsManager y almacenamiento privado (ADR-0006)
- Threat model: `docs/security/threat-model-odd-00.md`
- Revisión arquitectónica independiente
