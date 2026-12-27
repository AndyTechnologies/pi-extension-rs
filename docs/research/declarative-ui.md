# Investigación: UI declarativa TUI y GPUI (Track D)

## Estado

`PASS` — Esquema declarativo conceptual definido y validado contra los tipos reales de ExtensionUIContext de Pi v0.84.3.

## Fuente de verdad

- `ExtensionUIContext` en `@earendil-works/pi-coding-agent` v0.84.3
  - Archivo: `dist/core/extensions/types.d.ts`
  - Métodos UI reales: `select`, `confirm`, `input`, `notify`, `setWidget`, `setFooter`, `setHeader`, `setTitle`, `custom`, `pasteToEditor`, `setEditorText`, `getEditorText`, `editor`, `addAutocompleteProvider`, `setEditorComponent`, `getEditorComponent`, `theme`, `getAllThemes`, `getTheme`, `setTheme`, `getToolsExpanded`, `setToolsExpanded`
- Modo RPC relevante para extensiones WASM en Workers (`hasUI: true` en RPC)

## Arquitectura de Pi TUI

Pi TUI opera en modo interactivo (TUI) y modo RPC. En modo RPC (que es el modo relevante para extensiones WASM ejecutándose en Workers), el host TypeScript provee `ExtensionUIContext` con `hasUI: true`.

Las operaciones UI relevantes para una extensión Rust vía WASM son aquellas que se pueden expresar como datos serializables:

| Operación | Tipo de datos | Reproducible desde Rust |
|-----------|--------------|-------------------------|
| `select(title, options)` → `Promise<string\|undefined>` | Datos serializables | SÍ |
| `confirm(title, message)` → `Promise<boolean>` | Datos serializables | SÍ |
| `input(title, placeholder?)` → `Promise<string\|undefined>` | Datos serializables | SÍ |
| `notify(message, type?)` | Datos serializables | SÍ |
| `setStatus(key, text)` | Datos serializables | SÍ |
| `setWorkingMessage(message?)` | Datos serializables | SÍ |
| `setWorkingVisible(visible)` | Datos serializables | SÍ |
| `setTitle(title)` | Datos serializables | SÍ |
| `setTheme(name\|Theme)` | Datos serializables | SÍ (consulta) |
| `getEditorText()` → `string` | Datos serializables | SÍ |
| `setEditorText(text)` | Datos serializables | SÍ |
| `setWidget(key, content)` | Datos serializables | SÍ (string array) |
| `setFooter(factory)` | Componente pi-tui | NO (no serializable) |
| `setHeader(factory)` | Componente pi-tui | NO (no serializable) |
| `custom(factory)` → `Promise<T>` | Componente con focus | NO (no serializable) |
| `addAutocompleteProvider(factory)` | Proveedor de autocompletado | PARCIAL |

## Arquitectura de Gentle Shell GPUI

Gentle Shell GPUI (`gentle-shell-gpui-0.1.36`) interpreta superficies GenUI generadas por el agente. Los mecanismos relevantes:

- `extension_ui_request` / `extension_ui_response` — RPC para solicitudes de UI de extensiones
- `setWidget` — establecer widget arriba/abajo del editor
- Tool results y `details` — visualización de resultados de herramientas
- Mensajes personalizados — comunicación entre GPUI y el agente

El RPC actual de Pi permanece intacto. La UI declarativa de `pi-ext-rs` se integra sin modificar el contrato RPC existente.

## Modelo declarativo propuesto

El modelo es independiente del framework gráfico (TUI o GPUI). Se representa mediante datos serializables, no closures ni referencias JavaScript.

```
UiDocument
├── nodes: UiNode[]
├── actions: UiAction[]      (identificadores estables asociados a handlers Rust)
└── state: UiState           (estado serializable del documento)

UiNode
├── id: string               (identificador estable)
├── type: "container" | "text" | "input" | "checkbox" | "button" | "select" | "notify" | "widget"
├── props: Record<string, UiValue>
├── children: UiNode[]
└── actionId?: string        (referencia a una acción)

UiValue = string | number | boolean | null | UiValue[]

UiAction
├── id: string               (identificador estable, mapeado a handler Rust)
├── type: "button_click" | "input_change" | "checkbox_toggle" | "select_change" | "custom"
└── payload?: UiValue

UiEvent
├── actionId: string         (qué acción se disparó)
├── payload: UiValue         (datos del evento)
└── timestamp: number
```

## Ciclo de vida de eventos

```
Usuario interactúa con UI (TUI o GPUI)
        │
        ▼
Host TypeScript captura el evento
        │
        ▼
Host mapea actionId → handler Rust vía __host.callHost
        │
        ▼
WASM ejecuta el handler Rust (async vía JsFuture)
        │
        ▼
Rust retorna nuevo UiDocument o actualización de estado
        │
        ▼
Host aplica la actualización a la UI (TUI o GPUI)
```

## Estrategia de renderizado

| Renderer | Entrada | Salida | Componente Pi/GPUI |
|----------|---------|--------|-------------------|
| Pi TUI Renderer | UiDocument | Componentes pi-tui | `select`, `confirm`, `input`, `notify`, `setWidget`, `setStatus` |
| GPUI Renderer | UiDocument | Superficies GenUI | `extension_ui_request`, `setWidget`, tool results con `details` |

## POC conceptual

Se incluye un esquema declarativo serializable que representa:
- Contenedor, texto, input, checkbox, botón, select
- Acción con identificador estable
- Evento con payload
- Actualización de estado

El esquema puede traducirse a ambos entornos (TUI y GPUI) sin incluir dependencias de TUI/GPUI en el SDK.

## Limitaciones

- Componentes personalizados de pi-tui (`setFooter`, `setHeader`, `custom`, `setEditorComponent`) no son serializables y no se pueden reproducir desde Rust WASM.
- `onTerminalInput` solo disponible en modo TUI interactivo, no en Workers.
- El SDK no incluye dependencias de TUI/GPUI; el host es responsable del renderizado.

## Archivo de esquema

`research/pocs/declarative-ui/schema.json` — Esquema JSON del modelo declarativo.
