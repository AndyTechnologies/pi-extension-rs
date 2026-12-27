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
└─────────────────────────────────────────────────────────────┘
                               │
                               │ wasm-bindgen ABI
                               ▼
┌─────────────────────────────────────────────────────────────┐
│              pi-ext-sdk (WASM, wasm32-unknown-unknown)      │
│  • wasm-bindgen + wasm-bindgen-futures (encapsulados)      │
│  • PiContext.call_host() → Future → await                   │
│  • run_consumer() (punto de entrada de la extensión)        │
└─────────────────────────────────────────────────────────────┘
```

## Límites entre componentes

| Frontera | Tecnología | Dirección |
|----------|-----------|-----------|
| Host TS ↔ WASM | wasm-bindgen (ABI directa) | Bidireccional |
| Rust Futures ↔ JS Promises | wasm-bindgen-futures (`JsFuture`) | Bidireccional |
| Extensión ↔ Host | `__host.callHost` / `run_consumer` | Bidireccional |

## Decisiones clave (ADRs)

| ADR | Título | Estado |
|-----|--------|--------|
| ADR-0001 | Arquitectura de runtime: Core WASM + Node.js / Bun | Aceptado |
| ADR-0002 | Puente asíncrono: wasm-bindgen + wasm-bindgen-futures encapsulados | Aceptado |

## Estado actual (ODD-00, Track A completado)

- ✅ wasm-bindgen y wasm-bindgen-futures encapsulados en `pi-ext-sdk`
- ✅ POC verificable en Node.js y Bun
- ✅ Consumidor sin dependencia directa de wasm-bindgen
- ✅ Documentación: `docs/research/wasm-bindgen.md`
- ✅ ADRs: `docs/decisions/ADR-0001`, `docs/decisions/ADR-0002`

## Pendiente para ODD-00

- Track B: Aislamiento WASM en Worker, watchdog, terminación forzada
- Track C: Inventario de ExtensionAPI de Pi
- Track D: UI declarativa TUI/GPUI
- Track E: Protocolo y contrato semántico (ADR-0005)
- Track F: SettingsManager y almacenamiento privado (ADR-0006)
- Threat model: `docs/security/threat-model-odd-00.md`
- Revisión arquitectónica independiente
