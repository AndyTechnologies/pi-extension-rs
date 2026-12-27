# Investigación: Matriz de compatibilidad ExtensionAPI de Pi (Track C)

## Estado

`PASS` — Matriz completa basada en código fuente real.

## Fuente

Paquete: `@earendil-works/pi-coding-agent` versión **0.84.3**

Archivo de tipos fuente:
`/home/andy/.npm/_npx/2d88ef2af9274b5e/node_modules/@earendil-works/pi-coding-agent/dist/core/extensions/types.d.ts`

Runner fuente:
`/home/andy/.npm/_npx/2d88ef2af9274b5e/node_modules/@earendil-works/pi-coding-agent/dist/core/extensions/runner.d.ts`

URL del paquete: https://www.npmjs.com/package/@earendil-works/pi-coding-agent

## Metodología

Cada API de ExtensionAPI se clasifica en:

| Clasificación | Significado |
|---------------|-------------|
| `SUPPORTED` | Se puede exponer directamente desde Rust sin adaptador significativo |
| `SUPPORTED_WITH_ADAPTER` | Requiere un adaptador delgado en el host TypeScript |
| `PARTIALLY_SUPPORTED` | Solo parte de la funcionalidad es reproducible desde Rust |
| `NOT_SUPPORTED` | No se puede reproducir desde Rust WASM (requiere acceso al proceso host) |

## Matriz de ExtensionAPI

### Registro de eventos (`pi.on()`)

| API | Clasificación | Justificación | Adaptación Rust |
|-----|--------------|---------------|-----------------|
| `on("project_trust", handler)` | PARTIALLY_SUPPORTED | Requiere UI del host para preguntar al usuario | El host maneja el diálogo, notifica al WASM |
| `on("resources_discover", handler)` | PARTIALLY_SUPPORTED | El host descubre rutas de skills/prompts | El host responde con las rutas |
| `on("session_start", handler)` | SUPPORTED | Evento sin valor de retorno, solo notificación | wasm-bindgen exporta handler, host lo invoca |
| `on("session_info_changed", handler)` | SUPPORTED | Notificación simple | Igual |
| `on("session_before_switch", handler)` | SUPPORTED_WITH_ADAPTER | Puede cancelar (devuelve resultado) | El host espera respuesta del WASM vía Promise |
| `on("session_before_fork", handler)` | SUPPORTED_WITH_ADAPTER | Igual | Igual |
| `on("session_before_compact", handler)` | SUPPORTED_WITH_ADAPTER | Puede cancelar o proporcionar compactación | Igual |
| `on("session_compact", handler)` | SUPPORTED | Notificación post-compactación | Igual |
| `on("session_compact_failed", handler)` | SUPPORTED | Notificación de fallo | Igual |
| `on("session_shutdown", handler)` | SUPPORTED | Notificación de apagado | Igual |
| `on("session_before_tree", handler)` | SUPPORTED_WITH_ADAPTER | Puede cancelar | Igual |
| `on("session_tree", handler)` | SUPPORTED | Notificación de navegación | Igual |
| `on("context", handler)` | SUPPORTED_WITH_ADAPTER | Puede modificar mensajes (devuelve messages) | Host envía mensajes, WASM responde |
| `on("before_provider_request", handler)` | PARTIALLY_SUPPORTED | Puede reemplazar payload | Host envía payload, WASM puede devolver reemplazo |
| `on("before_provider_headers", handler)` | PARTIALLY_SUPPORTED | Mutación in-place de headers | Host aplica mutaciones sugeridas por WASM |
| `on("after_provider_response", handler)` | SUPPORTED | Notificación post-respuesta | Igual |
| `on("before_agent_start", handler)` | SUPPORTED_WITH_ADAPTER | Puede reemplazar system prompt y mensaje | Host espera respuesta del WASM |
| `on("agent_start", handler)` | SUPPORTED | Notificación | Igual |
| `on("agent_end", handler)` | SUPPORTED | Notificación con mensajes | Igual |
| `on("agent_settled", handler)` | SUPPORTED | Notificación | Igual |
| `on("turn_start", handler)` | SUPPORTED | Notificación | Igual |
| `on("turn_end", handler)` | SUPPORTED | Notificación | Igual |
| `on("message_start", handler)` | SUPPORTED | Notificación | Igual |
| `on("message_update", handler)` | SUPPORTED | Notificación durante streaming | Igual |
| `on("message_end", handler)` | SUPPORTED_WITH_ADAPTER | Puede reemplazar mensaje | Host espera respuesta del WASM |
| `on("tool_execution_start", handler)` | SUPPORTED | Notificación | Igual |
| `on("tool_execution_update", handler)` | SUPPORTED | Notificación con output parcial | Igual |
| `on("tool_execution_end", handler)` | SUPPORTED | Notificación con resultado | Igual |
| `on("model_select", handler)` | SUPPORTED | Notificación | Igual |
| `on("thinking_level_select", handler)` | SUPPORTED | Notificación | Igual |
| `on("tool_call", handler)` | SUPPORTED_WITH_ADAPTER | Puede bloquear (devuelve block/reason/terminate) | Host espera veredicto del WASM |
| `on("tool_result", handler)` | SUPPORTED_WITH_ADAPTER | Puede modificar resultado | Host espera respuesta del WASM |
| `on("user_bash", handler)` | PARTIALLY_SUPPORTED | Puede proporcionar operations/result personalizados | Host ejecuta bash, WASM puede sobrescribir |
| `on("input", handler)` | SUPPORTED_WITH_ADAPTER | Puede transformar o handled el input | Host espera acción del WASM |

### Registro de herramientas y comandos

| API | Clasificación | Justificación | Adaptación Rust |
|-----|--------------|---------------|-----------------|
| `registerTool(tool)` | SUPPORTED_WITH_ADAPTER | ToolDefinition usa TypeBox (TSchema) | Host provee schema, Rust define execute() vía wasm-bindgen |
| `registerCommand(name, options)` | SUPPORTED_WITH_ADAPTER | Handler recibe args y ExtensionCommandContext | Host expone comando, WASM implementa handler async |
| `registerShortcut(shortcut, options)` | SUPPORTED_WITH_ADAPTER | Handler recibe ExtensionContext | Igual |
| `registerFlag(name, options)` | SUPPORTED | Registro simple de bandera | Host almacena valor, WASM lee vía getFlag() |
| `getFlag(name)` | SUPPORTED | Lectura de bandera | Host devuelve valor al WASM |
| `registerMessageRenderer(customType, renderer)` | NOT_SUPPORTED | Renderer devuelve Component de pi-tui (UI nativa) | No reproducible desde WASM |
| `registerMarkdownTransformer(transformer)` | SUPPORTED_WITH_ADAPTER | Función pura string→string | WASM expone transformación, host la aplica |
| `registerEntryRenderer(customType, renderer)` | NOT_SUPPORTED | Renderer devuelve Component de pi-tui | No reproducible desde WASM |

### Comunicación y mensajes

| API | Clasificación | Justificación | Adaptación Rust |
|-----|--------------|---------------|-----------------|
| `sendMessage(message, options)` | SUPPORTED | Envía mensaje personalizado a la sesión | Host expone función, WASM la llama |
| `sendUserMessage(content, options)` | SUPPORTED | Envía mensaje de usuario, dispara turno | Igual |
| `appendEntry(customType, data)` | SUPPORTED | Añade entrada persistente a la sesión | Igual |
| `setSessionName(name)` | SUPPORTED | Cambia nombre de sesión | Igual |
| `getSessionName()` | SUPPORTED | Lee nombre de sesión | Host devuelve valor al WASM |
| `setLabel(entryId, label)` | SUPPORTED | Etiqueta una entrada | Igual |
| `exec(command, args, options)` | PARTIALLY_SUPPORTED | Ejecuta comando shell del host | El host ejecuta, WASM solicita vía __host.callHost |
| `getActiveTools()` | SUPPORTED | Lista herramientas activas | Host devuelve lista al WASM |
| `getAllTools()` | SUPPORTED | Lista todas las herramientas con metadatos | Host devuelve ToolInfo[] al WASM |
| `setActiveTools(toolNames)` | SUPPORTED | Activa/desactiva herramientas | Host aplica, WASM solicita |
| `getCommands()` | SUPPORTED | Lista slash commands | Host devuelve lista al WASM |
| `setModel(model)` | SUPPORTED | Cambia el modelo actual | Host aplica, WASM solicita |
| `getThinkingLevel()` | SUPPORTED | Lee nivel de thinking | Host devuelve valor al WASM |
| `setThinkingLevel(level)` | SUPPORTED | Cambia nivel de thinking | Host aplica |
| `registerProvider(provider)` / `registerProvider(name, config)` | SUPPORTED_WITH_ADAPTER | Registro de proveedor LLM | Host registra proveedor, WASM solicita |
| `unregisterProvider(name)` | SUPPORTED | Desregistra proveedor | Host aplica |

### Contexto de extensión (`ctx` en handlers)

| API | Clasificación | Justificación | Adaptación Rust |
|-----|--------------|---------------|-----------------|
| `ctx.ui.select()` | SUPPORTED_WITH_ADAPTER | Diálogo de selección | Host muestra diálogo, devuelve elección al WASM |
| `ctx.ui.confirm()` | SUPPORTED_WITH_ADAPTER | Diálogo de confirmación | Igual |
| `ctx.ui.input()` | SUPPORTED_WITH_ADAPTER | Diálogo de entrada de texto | Igual |
| `ctx.ui.notify()` | SUPPORTED | Notificación simple | Host muestra notificación |
| `ctx.ui.onTerminalInput()` | NOT_SUPPORTED | Solo modo TUI interactivo | No aplica a WASM en Worker |
| `ctx.ui.setStatus()` | SUPPORTED | Texto de estado en footer | Host actualiza UI |
| `ctx.ui.setWorkingMessage()` | SUPPORTED | Mensaje de carga durante streaming | Host actualiza UI |
| `ctx.ui.setWorkingVisible()` | SUPPORTED | Mostrar/ocultar loader | Host actualiza UI |
| `ctx.ui.setWorkingIndicator()` | SUPPORTED | Configurar indicador animado | Host actualiza UI |
| `ctx.ui.setHiddenThinkingLabel()` | SUPPORTED | Etiqueta para thinking blocks | Host actualiza UI |
| `ctx.ui.setWidget()` | SUPPORTED_WITH_ADAPTER | Widget arriba/abajo del editor | Host renderiza widget, WASM provee contenido |
| `ctx.ui.setFooter()` | NOT_SUPPORTED | Componente footer personalizado de pi-tui | No reproducible desde WASM |
| `ctx.ui.setHeader()` | NOT_SUPPORTED | Componente header personalizado | No reproducible desde WASM |
| `ctx.ui.setTitle()` | SUPPORTED | Título de terminal | Host actualiza |
| `ctx.ui.custom()` | NOT_SUPPORTED | Componente con focus de teclado | No reproducible desde WASM |
| `ctx.ui.pasteToEditor()` | SUPPORTED_WITH_ADAPTER | Pegar texto en editor | Host patea, WASM solicita |
| `ctx.ui.setEditorText()` | SUPPORTED_WITH_ADAPTER | Establecer texto del editor | Host establece |
| `ctx.ui.getEditorText()` | SUPPORTED | Leer texto del editor | Host devuelve al WASM |
| `ctx.ui.editor()` | SUPPORTED_WITH_ADAPTER | Editor multi-línea | Host abre editor, devuelve texto al WASM |
| `ctx.ui.addAutocompleteProvider()` | PARTIALLY_SUPPORTED | Proveedor de autocompletado | Host integra proveedor sugerido por WASM |
| `ctx.ui.setEditorComponent()` | NOT_SUPPORTED | Editor personalizado de pi-tui | No reproducible desde WASM |
| `ctx.ui.getEditorComponent()` | SUPPORTED | Leer editor actual | Host devuelve al WASM |
| `ctx.ui.theme` / `setTheme()` / `getAllThemes()` / `getTheme()` | SUPPORTED | Gestión de temas | Host gestiona, WASM consulta |
| `ctx.ui.getToolsExpanded()` / `setToolsExpanded()` | SUPPORTED | Estado de expansión de herramientas | Host gestiona |
| `ctx.mode` | SUPPORTED | Modo actual (tui/rpc/json/print) | Host devuelve al WASM |
| `ctx.hasUI` | SUPPORTED | Si hay UI disponible | Host devuelve al WASM |
| `ctx.cwd` | SUPPORTED | Directorio de trabajo actual | Host devuelve al WASM |
| `ctx.sessionManager` | PARTIALLY_SUPPORTED | Solo lectura, acceso a sesiones | Host expone métodos de consulta |
| `ctx.modelRegistry` | PARTIALLY_SUPPORTED | Resolución de API keys | Host expone consulta al WASM |
| `ctx.model` | SUPPORTED | Modelo actual | Host devuelve al WASM |
| `ctx.scopedModels` | SUPPORTED | Modelos con scope de sesión | Host devuelve lista al WASM |
| `ctx.thinkingLevel` | SUPPORTED | Nivel de thinking actual | Host devuelve al WASM |
| `ctx.isIdle()` | SUPPORTED | Si el agente está idle | Host devuelve boolean al WASM |
| `ctx.isProjectTrusted()` | SUPPORTED | Si el proyecto es de confianza | Host devuelve boolean al WASM |
| `ctx.signal` | SUPPORTED | Abort signal actual | Host devuelve al WASM (para cancelación) |
| `ctx.abort()` | SUPPORTED | Abortar operación actual | Host ejecuta abort |
| `ctx.hasPendingMessages()` | SUPPORTED | Si hay mensajes en cola | Host devuelve boolean al WASM |
| `ctx.shutdown()` | SUPPORTED | Apagar pi graceful | Host ejecuta shutdown |
| `ctx.getContextUsage()` | SUPPORTED | Uso de contexto (tokens) | Host devuelve ContextUsage al WASM |
| `ctx.compact()` | SUPPORTED | Trigger compaction | Host ejecuta compaction |
| `ctx.getSystemPrompt()` | SUPPORTED | System prompt actual | Host devuelve string al WASM |

### Contexto de comando (`ExtensionCommandContext`)

| API | Clasificación | Justificación | Adaptación Rust |
|-----|--------------|---------------|-----------------|
| `ctx.getSystemPromptOptions()` | SUPPORTED | Opciones de system prompt | Host devuelve al WASM |
| `ctx.waitForIdle()` | SUPPORTED | Esperar a que termine streaming | Host devuelve Promise al WASM |
| `ctx.newSession()` | SUPPORTED | Nueva sesión | Host ejecuta, devuelve resultado al WASM |
| `ctx.fork()` | SUPPORTED | Fork de sesión | Host ejecuta |
| `ctx.navigateTree()` | SUPPORTED | Navegar árbol de sesiones | Host ejecuta |
| `ctx.switchSession()` | SUPPORTED | Cambiar sesión | Host ejecuta |
| `ctx.reload()` | SUPPORTED | Recargar extensiones | Host ejecuta |

## Notas sobre Rust ↔ TypeScript

### Tipos que cruzan la frontera

| Tipo TS | Equivalente Rust | Notas |
|---------|-----------------|-------|
| `string` | `String` / `&str` | wasm-bindgen convierte automáticamente |
| `boolean` | `bool` | wasm-bindgen convierte automáticamente |
| `number` | `f64` / `i32` | wasm-bindgen convierte automáticamente |
| `Promise<T>` | `Future<T>` (via wasm-bindgen-futures) | `JsFuture::from(promise).await` |
| `AbortSignal` | `JsValue` | Referencia opaca, no se inspecciona desde Rust |
| `Component` (pi-tui) | N/A | Solo TypeScript, no cruza a Rust |
| `Theme` | N/A | Solo TypeScript |
| `TSchema` (TypeBox) | N/A | Schema definido en TS, Rust recibe valores validados |
| `AgentMessage` | N/A | Estructura compleja, se serializa como JSON en la frontera |

### Patrón de llamada desde Rust al host

```rust
// El host expone __host.callHost(method, args) → Promise<string>
let result: String = ctx.call_host("pi.sendUserMessage", json_payload).await?;
```

### Patrón de llamada desde el host a Rust

El host invoca funciones exportadas por wasm-bindgen:
- `run_consumer()` — punto de entrada de la extensión
- Handlers de eventos registrados por el SDK

## Limitaciones identificadas

1. **Componentes UI de pi-tui**: `setFooter`, `setHeader`, `custom`, `setEditorComponent`, `registerMessageRenderer`, `registerEntryRenderer` requieren componentes de pi-tui que no pueden ser creados desde Rust WASM. Clasificados como `NOT_SUPPORTED`.

2. **Terminal input**: `onTerminalInput` solo disponible en modo TUI interactivo, no en Workers. Clasificado como `NOT_SUPPORTED`.

3. **TypeBox schemas**: `ToolDefinition.parameters` usa `TSchema` de TypeBox. El schema se define en TypeScript y Rust recibe parámetros ya validados. No hay necesidad de replicar TypeBox en Rust.

4. **AgentMessage**: Estructura compleja con muchos campos. Se recomienda serializar como JSON en la frontera WASM↔Host para evitar mapear todos los campos a Rust.

5. **Modo de ejecución**: Algunas APIs solo tienen sentido en modo "tui" (UI personalizada). En modo "rpc" (que es el modo relevante para extensiones WASM en Workers), `hasUI` es true y la mayoría de APIs UI funcionan.

## Recomendación para `pi-ext-rs-sdk`

1. Exponer solo APIs clasificadas como `SUPPORTED` y `SUPPORTED_WITH_ADAPTER` en la API pública de Rust.
2. Las APIs `NOT_SUPPORTED` se documentan como no disponibles para extensiones WASM.
3. Usar JSON para estructuras complejas (AgentMessage, ToolResult, etc.) en la frontera.
4. El host TypeScript actúa como proxy para todas las operaciones de UI y sistema.

## Archivos relacionados

- `docs/decisions/ADR-0002-async-bridge.md` — Puente asíncrono wasm-bindgen
- `docs/decisions/ADR-0003-worker-isolation.md` — Aislamiento en Workers
- `docs/research/wasm-bindgen.md` — Investigación Track A
- `docs/research/wasm-isolation.md` — Investigación Track B
