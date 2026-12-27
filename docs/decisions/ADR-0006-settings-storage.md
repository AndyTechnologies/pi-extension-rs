# ADR-0006 — Almacenamiento de Settings y codificación de identificadores

## Contexto

Las extensiones Rust necesitan persistir configuraciones privadas sin acceso genérico al filesystem.

## Problema

Seleccionar un esquema de almacenamiento que permita múltiples objetos Settings por extensión, con identificadores lógicos y sin exponer rutas de archivo al desarrollador de extensiones.

## Decisión

Cada extensión tiene su propio directorio privado gestionado por el host. Los identificadores de Settings se codifican como:

```
s1-<hexadecimal UTF-8 del ID>.json
```

El host convierte identificadores lógicos en nombres de archivo seguros. El SDK Rust no recibe nunca rutas absolutas.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas |
|-------------|----------|-------------|
| Codificación hexadecimal UTF-8 (seleccionada) | Reversible, determinista, sin colisiones, seguro para nombres de archivo | Nombres de archivo largos (2× bytes del ID) |
| Hash (SHA-256) | Nombres cortos y fijos | No reversible, posible colisión teórica |
| Identificador directo (sin codificación) | Nombres cortos | Caracteres no seguros, riesgo de traversal, colisiones en case-insensitive |
| Base64 URL-safe | Más corto que hex | No reversible sin tabla, caracteres especiales posibles |

## Justificación

- Hexadecimal UTF-8 es completamente reversible y determinista.
- No hay colisiones (UTF-8 es inyectivo).
- Solo usa caracteres [0-9a-f], seguros en todos los sistemas de archivos.
- Compatible con case-sensitive e case-insensitive.
- Límite de 96 bytes UTF-8 produce nombres de máximo 200 caracteres, muy por debajo del límite de 255.

## Consecuencias

- Los nombres de archivo son más largos que el identificador original (2× + 8 chars).
- El host es responsable de la conversión ID → archivo y archivo → ID.
- No es cifrado: es solo codificación reversible para nombres de archivo seguros.

## Evidencia

- `docs/research/settings-manager.md` — análisis completo de codificación, persistencia, límites y seguridad.
- POC conceptual documentado (codificación, reversibilidad, Unicode, límites, colisiones).

## Estado

`Aceptado`
