# Investigación: SettingsManager y almacenamiento privado (Track F)

## Estado

`PASS` — API propuesta, formato de codificación, persistencia y POC conceptual.

## Objetivo

Definir un sistema de múltiples objetos Settings persistentes por extensión sin proporcionar acceso genérico al filesystem.

## Dirección arquitectónica establecida

- Cada extensión tiene su propio directorio privado.
- Cada extensión puede tener múltiples objetos Settings.
- La extensión proporciona identificadores lógicos, no nombres de archivo ni rutas.
- El host convierte los identificadores en tokens reversibles para generar nombres de archivos.
- Las configuraciones se descubren y cargan automáticamente.

## Codificación de identificadores

### Formato propuesto

```
s1-<hexadecimal UTF-8 del ID>.json
```

Ejemplo:

```text
ID:
mis-configuraciones

Archivo:
s1-6d69732d636f6e66696775726163696f6e6573.json
```

### Propiedades de la codificación

| Propiedad | Cumplimiento |
|-----------|-------------|
| Reversible | SÍ (hexadecimal UTF-8 es reversible) |
| Determinista | SÍ (mismo ID siempre produce mismo archivo) |
| Sin colisiones | SÍ (UTF-8 es inyectivo, hex no colisiona) |
| Seguro para nombres de archivo multiplataforma | SÍ (hexadecimal: [0-9a-f], sin caracteres especiales) |
| Compatible con case-sensitive e case-insensitive | SÍ (hex usa solo minúsculas) |

### Límites de longitud

Identificadores UTF-8 de máximo 96 bytes.

Nombre del archivo: `s1-` (3 chars) + hex (2 chars por byte) + `.json` (5 chars) = 8 + 2×96 = 200 caracteres máximo.

Esto está muy por debajo del límite de 255 caracteres de nombre de archivo en la mayoría de sistemas de archivos (ext4, NTFS, APFS).

**Nota importante**: Se trata de codificación reversible, no de cifrado ni protección de secretos.

## API pública propuesta

```rust
let manager = ctx.settings();

let mut settings = manager
    .open_or_create("mis-configuraciones")
    .await?;

settings.set("clave", "valor")?;
settings.set("key", "value")?;

let value: String = settings.get("clave")?;

settings.save().await?;
```

### API completa evaluada

| Método | Firma | Descripción |
|--------|-------|-------------|
| `open_or_create` | `async (id: &str) -> Result<Settings, Error>` | Abre o crea un Settings |
| `open` | `async (id: &str) -> Result<Option<Settings>, Error>` | Abre un Settings existente (None si no existe) |
| `create` | `async (id: &str) -> Result<Settings, Error>` | Crea un Settings nuevo (error si ya existe) |
| `list` | `async () -> Result<Vec<String>, Error>` | Lista IDs de Settings disponibles |
| `remove` | `async (id: &str) -> Result<bool, Error>` | Elimina un Settings |

### API de Settings

| Método | Firma | Descripción |
|--------|-------|-------------|
| `set` | `(key: &str, value: &str) -> Result<(), Error>` | Establece un valor (string) |
| `set_json` | `(key: &str, value: serde_json::Value) -> Result<(), Error>` | Establece un valor JSON |
| `get` | `(key: &str) -> Result<Option<String>, Error>` | Obtiene un valor (string) |
| `get_json` | `(key: &str) -> Result<Option<serde_json::Value>, Error>` | Obtiene un valor JSON |
| `remove` | `(key: &str) -> Result<bool, Error>` | Elimina una clave |
| `save` | `async () -> Result<(), Error>` | Guarda en disco de forma atómica |

**Decisión**: No se utiliza `IndexMut` como única fuente de verdad, ya que implicaría problemas con persistencia asíncrona, manejo de errores y concurrencia. En su lugar, los identificadores se recuperan desde los nombres codificados de los archivos.

## Persistencia

### Formato

JSON con versionado:

```json
{
  "version": 1,
  "id": "mis-configuraciones",
  "updated_at": "2026-12-27T13:00:00Z",
  "data": {
    "clave": "valor",
    "key": "value"
  }
}
```

### Migraciones

- Cada archivo JSON incluye un campo `version`.
- El SDK detecta la versión y aplica migraciones si es necesario.
- Las migraciones son funciones puras que transforman datos de una versión a otra.

### Atomic writes

- Escritura a archivo temporal + rename atómico.
- Recuperación ante interrupciones: si el archivo temporal existe sin rename, se descarta en el siguiente inicio.

### Concurrencia

- Un Settings por extensión se asume de acceso secuencial desde el hilo de la extensión.
- Operaciones concurrentes sobre el mismo Settings desde múltiples Workers no están soportadas en esta fase.

### Límites

- Tamaño máximo por archivo Settings: 1 MB (configurable por el host).
- Número máximo de Settings por extensión: 100 (configurable por el host).

### Directorios multiplataforma

| Plataforma | Ruta base |
|------------|-----------|
| Linux | `$XDG_DATA_HOME/pi-ext-rs/extensions/<ext-id>/settings/` |
| macOS | `~/Library/Application Support/pi-ext-rs/extensions/<ext-id>/settings/` |
| Windows | `%APPDATA%\pi-ext-rs\extensions\<ext-id>\settings\` |

El SDK Rust nunca recibe rutas absolutas. El host TypeScript es propietario de las operaciones de almacenamiento y provee el directorio privado al SDK.

### Seguridad

- La extensión no tiene funciones genéricas para leer o escribir archivos.
- Los identificadores de Settings se convierten en nombres de archivo seguros por el host.
- No hay protección contra traversal de directorios porque la extensión nunca proporciona nombres de archivo.

## POC conceptual

El POC demuestra:

1. Codificación de un ID a nombre de archivo.
2. Reversibilidad (nombre de archivo → ID).
3. Recuperación automática de Settings existentes.
4. Múltiples Settings por extensión.
5. Unicode en identificadores.
6. IDs inválidos (caracteres que no son UTF-8 válido).
7. Límites de longitud (96 bytes UTF-8).
8. Ausencia de colisiones entre IDs diferentes.

## Archivos

- `docs/research/settings-manager.md` — este documento
- `docs/decisions/ADR-0006-settings-storage.md` — decisión arquitectónica
