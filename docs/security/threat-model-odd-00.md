# Threat Model — ODD-00 (pi-ext-rs)

## Estado

`PASS` — Threat model consolidado con 10 amenazas identificadas, evaluadas y mitigadas.

## Metodología

Cada amenaza se evalúa con:

- **Escenario**: Descripción del ataque o fallo.
- **Superficie**: Componente o frontera afectada.
- **Impacto**: Consecuencia si se materializa.
- **Probabilidad cualitativa**: Baja / Media / Alta (justificada sin porcentajes inventados).
- **Mitigación**: Controles aplicados.
- **Evidencia**: Base técnica de la mitigación.
- **Riesgo residual**: Queda tras aplicar mitigaciones.

No se utilizan porcentajes inventados. Se distingue entre amenazas mitigadas y amenazas reducidas parcialmente.

---

## 1. Acceso no autorizado al filesystem

| Campo | Valor |
|-------|-------|
| Escenario | Una extensión WASM maliciosa intenta leer o escribir archivos fuera de su directorio privado mediante imports del sistema. |
| Superficie | Imports del módulo WASM, código JS generado por wasm-bindgen, host TypeScript. |
| Impacto | Alta — exposición o modificación de datos del usuario, código fuente, credenciales. |
| Probabilidad | Baja — el módulo WASM `wasm32-unknown-unknown` no tiene acceso directo a `process`, `fs`, `require` ni APIs de Node. El código JS generado por wasm-bindgen no usa `eval` ni `new Function()`. |
| Mitigación | - El módulo WASM solo recibe imports explícitos del host (vía `__host.callHost`).<br>- El host nunca expone `process`, `fs`, `child_process` ni APIs de sistema al WASM.<br>- El código JS generado fue inspeccionado: no usa `eval`, `Function` ni mecanismos dinámicos de ejecución. |
| Evidencia | POC Track A: `sdk_bg.js` inspeccionado, sin `eval`/`Function`, sin acceso a `process`/`fs`/`require`. |
| Riesgo residual | Bajo — solo mitigado parcialmente si el host expone inadvertidamente capacidades privilegiadas vía `__host.callHost`. |

---

## 2. Escape del almacenamiento (SettingsManager)

| Campo | Valor |
|-------|-------|
| Escenario | Una extensión intenta acceder a Settings de otra extensión mediante traversal de directorios o nombres de archivo manipulados. |
| Superficie | SettingsManager, codificación `s1-<hex>.json`, directorio privado de la extensión. |
| Impacto | Media — lectura o modificación de configuraciones de otras extensiones. |
| Probabilidad | Baja — el identificador se codifica a hexadecimal UTF-8 (solo [0-9a-f]), imposible de usar para traversal (`..`, `/`, etc.). El host es propietario del directorio y la conversión ID→archivo. |
| Mitigación | - Codificación reversible hexadecimal sin caracteres especiales.<br>- El host controla el directorio privado y nunca recibe nombres de archivo de la extensión.<br>- La extensión no tiene funciones genéricas de lectura/escritura de archivos. |
| Evidencia | `docs/research/settings-manager.md` — análisis de codificación, reversibilidad, límites y seguridad. |
| Riesgo residual | Bajo — mitigado. |

---

## 3. Acceso a `process` y APIs de Node

| Campo | Valor |
|-------|-------|
| Escenario | Una extensión WASM intenta acceder a `process.env`, `process.exit`, `child_process` u otras APIs de Node para escapar del aislamiento. |
| Superficie | Worker, imports del módulo WASM, código JS bootstrap. |
| Impacto | Alta — ejecución de comandos del sistema, acceso a variables de entorno, terminación del proceso. |
| Probabilidad | Muy baja — `wasm32-unknown-unknown` no proporciona `process` ni APIs de Node. El host no las inyecta en `__host.callHost`. |
| Mitigación | - Target `wasm32-unknown-unknown` sin acceso al filesystem ni al proceso.<br>- El host define `__host.callHost` con solo los métodos permitidos.<br>- El código JS generado no accede a `process` ni `globalThis.process`. |
| Evidencia | POC Track A: `sdk_bg.js` inspeccionado, solo accesos de solo lectura a `globalThis`/`self`/`window`/`global` para detección de entorno. |
| Riesgo residual | Muy bajo — mitigado. |

---

## 4. Ejecución de código no autorizado (glue generado)

| Campo | Valor |
|-------|-------|
| Escenario | El código JavaScript generado por wasm-bindgen introduce ejecución de código arbitrario (eval, new Function) que una extensión maliciosa podría aprovechar. |
| Superficie | Código JS generado por wasm-bindgen (`sdk_bg.js`). |
| Impacto | Alta — ejecución de código JavaScript arbitrario en el contexto del host. |
| Probabilidad | Muy baja — wasm-bindgen no genera `eval` ni `new Function`. El código generado usa APIs estándar de la plataforma web. |
| Mitigación | - Inspeccionar el código JS generado en cada build del SDK.<br>- Usar exclusivamente el código de bootstrap generado y controlado por la herramienta de compilación.<br>- El módulo WASM permanece como componente no confiable. |
| Evidencia | POC Track A: `sdk_bg.js` inspeccionado (≈20 KB), sin `eval`, `new Function`, ni ejecución dinámica. |
| Riesgo residual | Muy bajo — mitigado. |

---

## 5. Bucle infinito en WASM

| Campo | Valor |
|-------|-------|
| Escenario | Una extensión WASM entra en un bucle infinito síncrono, bloqueando el hilo de ejecución. |
| Superficie | WebAssembly module, Worker, event loop del host. |
| Impacto | Media — la extensión bloqueada consume CPU del Worker; si no hay Worker, bloquearía el event loop principal. |
| Probabilidad | Media — es un error común en extensiones de terceros. |
| Mitigación | - Un Worker independiente por extensión (ADR-0003).<br>- Watchdog en el hilo principal que llama `worker.terminate()` tras timeout.<br>- `worker.terminate()` detiene el hilo incluso si el WASM está en bucle infinito síncrono. |
| Evidencia | POC Track B: escenario de bucle infinito verificado en Node.js y Bun. Watchdog termina el Worker tras 3000 ms. El hilo principal sigue operativo. |
| Riesgo residual | Bajo — el Worker bloqueado se termina, pero el evento en curso se pierde y debe manejarse como fallo. |

---

## 6. Consumo excesivo de memoria

| Campo | Valor |
|-------|-------|
| Escenario | Una extensión WASM asigna memoria lineal excesiva (`memory.grow` repetido) o retiene referencias JS mediante closures, causando OOM. |
| Superficie | Memoria lineal de WebAssembly, `WebAssembly.Memory`, V8 heap del Worker, closures wasm-bindgen. |
| Impacto | Media — OOM del Worker, posible degradación del host. |
| Probabilidad | Media — posible en extensiones malintencionadas o con fugas de memoria. |
| Mitigación | - Límites de memoria lineal iniciales y máximos en el módulo WASM.<br>- `resourceLimits` de Node.js para Workers (heap del Worker).<br>- El host supervisa el tamaño de la memoria WASM y puede terminar el Worker.<br>- FinalizationRegistry en el código JS generado para limpieza de closures. |
| Evidencia | POC Track A: `sdk_bg.js` usa `FinalizationRegistry` para limpieza de punteros WASM y closures. |
| Riesgo residual | Medio — no se implementaron límites específicos de memoria WASM en el POC. Requiere configuración explícita del host en producción. |

---

## 7. Acceso a otras extensiones

| Campo | Valor |
|-------|-------|
| Escenario | Una extensión intenta comunicarse con o acceder al estado de otra extensión ejecutándose en el mismo host. |
| Superficie | Workers, MessagePort, directorios privados de Settings, estado del host. |
| Impacto | Media — fuga de datos entre extensiones, manipulación de estado ajeno. |
| Probabilidad | Baja — cada extensión tiene su propio Worker y su propio directorio privado. No hay canal compartido entre Workers salvo el host. |
| Mitigación | - Worker independiente por extensión (aislamiento de hilo).<br>- Directorio privado por extensión para Settings.<br>- El host es el único intermediario y controla qué mensajes se entregan a cada Worker. |
| Evidencia | POC Track B: Worker independiente por extensión, comunicación solo vía `parentPort` ↔ host. |
| Riesgo residual | Bajo — mitigado por aislamiento de Worker y directorio privado. |

---

## 8. Abuso de Pi ExtensionAPI

| Campo | Valor |
|-------|-------|
| Escenario | Una extensión abusa de la ExtensionAPI de Pi para realizar operaciones no autorizadas (ejecutar comandos bash, acceder a sesiones ajenas, cambiar modelo, etc.). |
| Superficie | `__host.callHost`, ExtensionAPI expuesta al WASM. |
| Impacto | Media — operaciones no autorizadas en nombre del usuario. |
| Probabilidad | Media — depende de qué APIs exponga el host a través de `__host.callHost`. |
| Mitigación | - El host expone solo un subconjunto controlado de ExtensionAPI vía `__host.callHost`.<br>- Cada operación válida se valida en el host antes de ejecutarse.<br>- Las APIs clasificadas como `NOT_SUPPORTED` (componentes pi-tui, terminal input) no se exponen. |
| Evidencia | `docs/research/pi-extension-api-matrix.md` — clasificación de APIs y adaptación necesaria. |
| Riesgo residual | Medio — depende del alcance de APIs que el host decida exponer. Requiere revisión de cada operación expuesta. |

---

## 9. Operaciones pendientes (MessagePort)

| Campo | Valor |
|-------|-------|
| Escenario | Una operación asíncrona queda pendiente cuando el Worker es terminado por el watchdog, dejando callbacks sin resolver o estado inconsistente. |
| Superficie | MessagePort, PendingCalls map, `JsFuture`, watchdog. |
| Impacto | Baja/Media — llamadas pendientes rechazadas, posibles fugas de memoria en el mapa de pending calls. |
| Probabilidad | Media — el watchdog terminará Workers en operaciones largas. |
| Mitigación | - El host rechaza o cancela operaciones pendientes al terminar un Worker.<br>- `JsFuture` se rechaza cuando la Promise del host se resuelve con error o el Worker termina.<br>- Mapa de pending calls con cleanup tras terminación. |
| Evidencia | POC Track B: escenario de recuperación tras terminación verificado. Nuevo Worker creado tras terminación del anterior. |
| Riesgo residual | Bajo — mitigado por cleanup de pending calls y recuperación del host. |

---

## 10. Corrupción de estado (persistencia Settings)

| Campo | Valor |
|-------|-------|
| Escenario | Interrupción durante escritura de un archivo Settings (corte de energía, fallo del proceso) deja el archivo corrupto o parcial. |
| Superficie | SettingsManager, atomic writes, archivos JSON. |
| Impacto | Media — pérdida de configuración de la extensión, imposible de recuperar. |
| Probabilidad | Baja — escrituras atómicas reducen drásticamente el riesgo. |
| Mitigación | - Escritura a archivo temporal + rename atómico.<br>- Si existe un archivo temporal sin rename al iniciar, se descarta.<br>- Versionado de archivos JSON para detectar corrupción.<br>- Migraciones para recuperar formato anterior si es posible. |
| Evidencia | `docs/research/settings-manager.md` — atomic writes, versionado, migraciones. |
| Riesgo residual | Bajo — mitigado por escrituras atómicas y versionado. |

---

## 11. ABI incompatible (loader)

| Campo | Valor |
|-------|-------|
| Escenario | Una versión futura del SDK cambia la ABI (funciones exportadas, firmas) y rompe extensiones ya compiladas. |
| Superficie | wasm-bindgen exports, `run_consumer`, `__host.callHost` contract. |
| Impacto | Media — extensiones existentes dejan de funcionar tras actualización del SDK. |
| Probabilidad | Media — inevitable en evolución de SDK sin versionado estricto. |
| Mitigación | - Versionado semántico del contrato (ADR-0005).<br>- El contrato semántico es independiente del transporte.<br>- El loader valida la versión de la extensión antes de cargarla.<br>- Mantener retrocompatibilidad de funciones exportadas críticas. |
| Evidencia | `docs/decisions/ADR-0005-communication-architecture.md` — contrato semántico versionado. |
| Riesgo residual | Medio — requiere disciplina de versionado en el desarrollo del SDK. |

---

## 12. Worker bloqueado (watchdog fallido)

| Campo | Valor |
|-------|-------|
| Escenario | El watchdog no detecta un Worker bloqueado (por ejemplo, operación legítimamente larga que excede el timeout). |
| Superficie | Watchdog, políticas de timeout por categoría de operación. |
| Impacto | Baja — falsa positiva: operación legítima terminada prematuramente. |
| Probabilidad | Media — depende de la configuración de timeouts. |
| Mitigación | - Políticas de timeout por categoría de operación (no timeout global pequeño).<br>- Distinguir entre timeout de inicialización, timeout de operación, operación legítimamente larga, ausencia de progreso, Worker bloqueado.<br>- Heartbeats y mecanismos de progreso (no depender exclusivamente de ellos para detectar bucles infinitos). |
| Evidencia | `docs/research/wasm-isolation.md` — políticas por categoría de operación. |
| Riesgo residual | Bajo — mitigado por políticas diferenciadas de timeout. |

---

## Resumen de riesgos residuales

| Riesgo residual | Nivel | Nota |
|-----------------|-------|------|
| Acceso inadvertido a capacidades privilegiadas vía `__host.callHost` | Bajo | Depende de qué APIs exponga el host |
| Límites de memoria WASM no configurados | Medio | Requiere configuración explícita del host en producción |
| Alcance de APIs ExtensionAPI expuestas | Medio | Requiere revisión de cada operación |
| Disciplina de versionado del SDK | Medio | Requiere semver estricto en el loader |

## Conclusión

El modelo Worker por extensión con wasm-bindgen encapsulado proporciona un aislamiento adecuado para extensiones de terceros de confianza limitada. Los riesgos residuales principales son de configuración (límites de memoria, alcance de APIs) y no de fallo arquitectónico fundamental.

No se promete aislamiento absoluto: un Worker no es un sandbox de sistema operativo. Para extensiones de terceros no confiables, se recomienda mecanismos adicionales de sandboxing (proceso separado, contenedor, seccomp, etc.).
