# ADR-0005 — Arquitectura de comunicación y contrato semántico

## Contexto

`pi-ext-rs` necesita un contrato de comunicación entre el host TypeScript (Pi/Gentle Shell) y las extensiones Rust compiladas a WASM. El contrato debe ser independiente del transporte para poder evolucionar hacia un backend nativo en el futuro.

## Problema

Seleccionar el protocolo de comunicación entre capas sin realizar benchmarks innecesarios ni reabrir decisiones ya tomadas.

## Decisión

La arquitectura de comunicación está definida en tres capas:

### 1. WASM (transporte actual)

| Frontera | Tecnología |
|----------|-----------|
| Rust WASM ↔ TypeScript Host | wasm-bindgen (ABI directa) |
| Rust Futures ↔ JavaScript Promises | wasm-bindgen-futures (`JsFuture`) |

No se utiliza JSON-RPC como transporte interno de WASM. El único canal es `__host.callHost(method, args)` → `Promise<string>` (exportado por el host) y las funciones exportadas por el módulo WASM (invocadas por el host).

### 2. Contrato semántico (compartido, versionado)

Un contrato independiente del transporte que especifica:

- **Versiones**: `major.minor.patch` semver
- **Inicialización**: handshake extensión ↔ host
- **Identidad**: ID de extensión, ID de sesión, ID de request
- **Operaciones**: nombre de operación, argumentos, resultados
- **Errores**: código de error, mensaje, contexto
- **Request IDs**: correlación request ↔ respuesta
- **Cancelaciones**: señal de aborto para operaciones en curso
- **Notificaciones**: eventos unidireccionales host → extensión
- **Eventos**: ciclo de vida (session_start, tool_call, etc.)
- **Streaming**: resultados parciales con backpressure
- **Backpressure**: control de flujo para operaciones largas
- **Desconexiones**: manejo de cierre de Worker o pérdida de conexión
- **Ciclo de vida**: init → ready → running → shutdown

### 3. Backend nativo futuro

**JSON-RPC 2.0 sobre JSONL mediante stdin/stdout.** No se implementa en esta fase. Se especifica cómo representar:

- Requests: `{ jsonrpc: "2.0", id, method, params }`
- Responses: `{ jsonrpc: "2.0", id, result|error }`
- Notifications: `{ jsonrpc: "2.0", method, params }`
- Errors: `{ code, message, data }`
- Cancellation: request ID vinculado a señal de aborto
- Streaming: mensajes JSONL parciales
- Handshake: inicialización de sesión de extensión
- Shutdown: cierre ordenado

### 4. Pi ↔ GPUI

El RPC actual de Pi permanece intacto. No se modifica el contrato existente. El nuevo loader de extensiones WASM se integra sobre el contrato actual sin cambios.

## Alternativas descartadas

| Alternativa | Motivo de descarte |
|-------------|-------------------|
| gRPC | Sobrecarga innecesaria para comunicación intra-proceso |
| Protobuf | Requiere compilación de schemas, mayor complejidad |
| Benchmark de protocolos | Prohibido por decisión arquitectónica (sección 3 del spec ODD-00) |
| JSON-RPC como transporte WASM interno | wasm-bindgen ya provee ABI directa más eficiente |

## Justificación

- wasm-bindgen es el estándar de facto para Rust ↔ JavaScript vía WASM.
- El contrato semántico independiente del transporte permite migrar a JSON-RPC 2.0 en el futuro sin reescribir el SDK.
- Mantener el RPC actual de Pi intacto evita regressiones en el sistema existente.

## Consecuencias

- El SDK Rust no depende de JSON-RPC ni de ningún protocolo de serialización adicional.
- El host TypeScript es responsable de traducir entre el contrato semántico y el transporte real (wasm-bindgen ahora, JSON-RPC en el futuro).
- La versionación del contrato permite evolucionar el SDK sin romper extensiones existentes.

## Estado

`Aceptado`
