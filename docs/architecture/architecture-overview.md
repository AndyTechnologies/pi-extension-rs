# Arquitectura general — pi-ext-rs (ODD-00 COMPLETADO)

## Visión de alto nivel

`pi-ext-rs` es una capa de compatibilidad para desarrollar extensiones de Pi/Gentle Shell en Rust, compiladas a WebAssembly Core y ejecutadas mediante el motor WebAssembly integrado en Node.js / Bun.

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
| ADR-0005 | Arquitectura de comunicación y contrato semántico | Aceptado |
| ADR-0006 | Almacenamiento de Settings y codificación de identificadores | Aceptado |

## Estado final de ODD-00

### Track A — wasm-bindgen SDK abstraction ✅ PASS
- wasm-bindgen y wasm-bindgen-futures encapsulados en `pi-ext-sdk`
- Consumidor sin dependencia directa de wasm-bindgen
- POC verificable en Node.js v26.8.1 y Bun 1.5.0
- `docs/research/wasm-bindgen.md`
- AC02, AC03 — PASS

### Track B — Worker isolation ✅ PASS
- Worker por extensión con comunicación bidireccional vía MessagePort
- Watchdog en hilo principal que detecta y termina Workers bloqueados
- Terminación forzada no afecta al hilo principal ni a otros Workers
- Recuperación: nuevo Worker creado tras terminación
- POC verificable en Node.js v26.8.1 y Bun 1.5.0
- `docs/research/wasm-isolation.md`, `docs/decisions/ADR-0003`
- AC04, AC05, AC06, AC07, AC08 — PASS

### Track C — ExtensionAPI matrix ✅ PASS
- Inventario completo de ExtensionAPI v0.84.3 (@earendil-works/pi-coding-agent)
- Clasificación: SUPPORTED / SUPPORTED_WITH_ADAPTER / PARTIALLY_SUPPORTED / NOT_SUPPORTED
- Mapeo de tipos TS a Rust en la frontera WASM
- `docs/research/pi-extension-api-matrix.md`
- AC11 — PASS

### Track D — UI declarativa TUI/GPUI ✅ PASS
- Modelo declarativo serializable independiente del framework
- Esquema JSON (`research/pocs/declarative-ui/schema.json`)
- Ejemplo de documento UI (`research/pocs/declarative-ui/example.json`)
- Matriz de renderizado Pi TUI / GPUI
- `docs/research/declarative-ui.md`
- AC14 — PASS

### Track E — Protocolo y contrato semántico ✅ PASS
- Contrato semántico versionado independiente del transporte
- JSON-RPC 2.0 futuro para backend nativo (no implementado en ODD-00)
- Pi ↔ GPUI RPC intacto
- `docs/decisions/ADR-0005`
- AC15, AC16 — PASS

### Track F — SettingsManager y almacenamiento privado ✅ PASS
- Codificación `s1-<hex UTF-8>.json` (reversible, determinista, sin colisiones)
- API: open_or_create, open, create, list, remove, set, get, save
- Escritura atómica, versionado, migraciones
- Directorios multiplataforma (XDG, App Support, AppData)
- `docs/research/settings-manager.md`, `docs/decisions/ADR-0006`
- AC17, AC18 — PASS

### Threat model ✅ PASS
- 12 amenazas identificadas y evaluadas
- Mitigaciones y riesgos residuales documentados
- `docs/security/threat-model-odd-00.md`
- AC10 — PASS

### Revisión arquitectónica independiente ✅ COMPLETADO
- Informe de auditoría con problemas y recomendaciones
- `docs/architecture/arch-review-odd-00.md`
- AC19 — PASS (APROBADO_CON_OBSERVACIONES)

## Pendiente para ODD-01 (recomendaciones de la revisión)

1. Implementar límites de memoria lineal WASM (alta prioridad)
2. Demostrar consumidor en crate separado (cross-crate wasm-bindgen)
3. Implementar renderizadores UI definitivos (Pi TUI y GPUI)
4. Añadir validación de versión en el loader
5. Añadir detección de versión de Pi en runtime

## Resultado final

`READY_FOR_ODD_01`
