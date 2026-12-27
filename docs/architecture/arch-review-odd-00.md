# Revisión arquitectónica independiente — ODD-00

## Estado

`COMPLETADO` — Informe de auditoría con problemas identificados, evidencias y recomendaciones concretas.

## Alcance

Revisión de la arquitectura completa de `pi-ext-rs` tal como quedó documentada al finalizar ODD-00:

- Track A: wasm-bindgen SDK abstraction (POC verificado)
- Track B: Worker isolation, watchdog, terminación forzada (POC verificado)
- Track C: ExtensionAPI matrix (basada en código fuente real v0.84.3)
- Track D: UI declarativa TUI/GPUI (esquema conceptual)
- Track E: Protocolo y contrato semántico (ADR-0005)
- Track F: SettingsManager y almacenamiento privado (ADR-0006)
- Threat model (`docs/security/threat-model-odd-00.md`)

## 1. Coherencia entre SDK y host

### Hallazgo

El SDK define `PiContext.call_host(method, args)` como el único canal WASM→Host, y el host define `__host.callHost`. Esta coherencia está demostrada en los POCs de Track A y Track B.

### Evidencia

- `research/pocs/wasm-bindgen-facade/sdk/src/lib.rs` — `raw_call_host` import de `__host.callHost`
- `research/pocs/wasm-worker-isolation/sdk/src/lib.rs` — mismo patrón
- Ambos POCs ejecutados correctamente en Node.js y Bun

### Veredicto

`PASS` — La frontera WASM↔Host está bien definida y funciona en ambos runtimes.

---

## 2. Separación entre ABI y protocolo semántico

### Hallazgo

ADR-0005 establece tres capas: (1) wasm-bindgen ABI para WASM actual, (2) contrato semántico compartido versionado, (3) JSON-RPC 2.0 futuro para backend nativo. Esta separación es correcta y permite evolucionar el transporte sin romper el SDK.

### Evidencia

- `docs/decisions/ADR-0005-communication-architecture.md` — tres capas definidas
- `docs/research/pi-extension-api-matrix.md` — mapeo de APIs ExtensionAPI al contrato

### Veredicto

`PASS` — La separación entre ABI y protocolo semántico está claramente establecida.

---

## 3. Independencia de Node.js y Bun

### Hallazgo

Ambos POCs (Track A y Track B) se ejecutaron correctamente en Node.js v26.8.1 y Bun 1.5.0 sin cambios de código. Sin embargo, hay diferencias documentadas:

- Node.js `worker_threads` dispara evento `exit` tras `terminate()`; Bun no lo hace de forma confiable (requiere `Promise.race`).
- `initSync` muestra advertencia de parámetros deprecados en ambos runtimes.

### Evidencia

- POC Track A ejecutado en Node.js y Bun
- POC Track B ejecutado en Node.js y Bun
- `docs/research/wasm-isolation.md` — matriz de diferencias Node/Bun

### Veredicto

`PASS` — Independencia de runtime demostrada experimentalmente, con diferencias documentadas.

---

## 4. Capacidad de reemplazar wasm-bindgen en el futuro

### Hallazgo

wasm-bindgen y wasm-bindgen-futures están encapsulados internamente en `pi-ext-sdk`. El consumidor no declara dependencia directa. Sin embargo, el POC de Track A integra el módulo `consumer` dentro del mismo crate que el SDK (un solo `.wasm`). Un consumidor en crate separado requeriría configuración adicional de wasm-bindgen cross-crate, que no fue demostrada.

### Evidencia

- `research/pocs/wasm-bindgen-facade/sdk/src/lib.rs` — módulo `consumer` integrado en el mismo crate
- `docs/research/wasm-bindgen.md` — limitación documentada

### Veredicto

`PASS_CONDICIONAL` — La encapsulación funciona, pero la separación de consumidor en crate separado no fue demostrada. Recomendación: demostrar en ODD-01.

---

## 5. Independencia de TUI y GPUI

### Hallazgo

El modelo declarativo de UI (Track D) es independiente del framework gráfico. Sin embargo, los renderizadores definitivos para Pi TUI y GPUI no fueron implementados (solo el esquema conceptual y el POC de serialización).

### Evidencia

- `docs/research/declarative-ui.md` — esquema declarativo, matriz de renderizado, limitaciones
- `research/pocs/declarative-ui/schema.json` — esquema JSON
- `research/pocs/declarative-ui/example.json` — ejemplo de documento UI

### Veredicto

`PASS_CONDICIONAL` — El modelo declarativo está especificado, pero los renderizadores definitivos quedan para ODD-01.

---

## 6. Seguridad del modelo Worker

### Hallazgo

El modelo Worker por extensión con watchdog proporciona aislamiento adecuado para extensiones de confianza limitada. El threat model identifica 12 amenazas con mitigaciones. Sin embargo, no se promete aislamiento absoluto: un Worker no es un sandbox de sistema operativo.

### Evidencia

- `docs/security/threat-model-odd-00.md` — 12 amenazas evaluadas
- POC Track B: bucle infinito terminado por watchdog, hilo principal no afectado
- `docs/research/wasm-isolation.md` — límites de memoria, imports, capacidades

### Veredicto

`PASS` — Seguridad adecuada para el alcance de ODD-00, con limitaciones documentadas.

---

## 7. Gestión de recursos

### Hallazgo

No se implementaron límites específicos de memoria lineal WASM en el POC. El threat model identifica el consumo excesivo de memoria como riesgo residual medio. Se requiere configuración explícita del host en producción (límites de memoria lineal, `resourceLimits` de Node, supervisión del tamaño de memoria WASM).

### Evidencia

- `docs/security/threat-model-odd-00.md` — amenaza 6 (consumo excesivo de memoria), riesgo residual medio
- `docs/research/wasm-isolation.md` — límite de documentación, no implementado

### Veredicto

`FAIL_CONDICIONAL` — Pendiente para ODD-01: implementar límites de memoria lineal WASM y supervisión del host.

---

## 8. Evolución de ABI

### Hallazgo

El contrato semántico está versionado (ADR-0005), pero no se demostró un mecanismo de validación de versión en el loader. Una extensión compilada con una versión diferente del SDK podría romper en tiempo de ejecución.

### Evidencia

- `docs/decisions/ADR-0005-communication-architecture.md` — versionado semántico del contrato

### Veredicto

`FAIL_CONDICIONAL` — Pendiente para ODD-01: mecanismo de validación de versión en el loader.

---

## 9. Compatibilidad con futuras versiones de Pi

### Hallazgo

La matriz de ExtensionAPI se basó en `@earendil-works/pi-coding-agent` v0.84.3. Si Pi lanza una versión incompatible, el SDK necesitaría actualización. No se demostró un mecanismo de detección de versión de Pi en tiempo de ejecución.

### Evidencia

- `docs/research/pi-extension-api-matrix.md` — basada en v0.84.3

### Veredicto

`PASS_CONDICIONAL` — Matriz completa para v0.84.3, pero sin mecanismo de detección de versión de Pi.

---

## 10. Complejidad de mantenimiento

### Hallazgo

La arquitectura tiene múltiples capas (SDK, host, Worker, contrato semántico, adaptadores UI). Esto es apropiado para el alcance, pero añade complejidad. El riesgo de rigidez arquitectónica es bajo porque las decisiones están documentadas y separadas por ADRs.

### Evidencia

- 6 ADRs creados (ADR-0001 a ADR-0006)
- Documentación de arquitectura en `docs/architecture/`

### Veredicto

`PASS` — Complejidad adecuada, bien documentada.

---

## 11. Rigidez arquitectónica

### Hallazgo

Las decisiones clave están encapsuladas en ADRs y el contrato semántico es independiente del transporte. Esto permite modificar capas individuales sin reescribir todo el sistema.

### Evidencia

- ADR-0001 (runtime), ADR-0002 (async bridge), ADR-0003 (worker isolation), ADR-0005 (protocol), ADR-0006 (settings)

### Veredicto

`PASS` — Baja rigidez gracias a la separación de capas.

---

## 12. Fragilidad

### Hallazgo

Los puntos más frágiles son:

1. El código JS generado por wasm-bindgen (`sdk_bg.js`) — si wasm-bindgen cambia su salida, el host necesita adaptación.
2. La versión de Pi Coding Agent (v0.84.3) — si cambia la ExtensionAPI, la matriz necesita actualización.
3. Los límites de memoria WASM — no implementados en el POC.

### Evidencia

- `docs/research/wasm-bindgen.md` — análisis del código JS generado
- `docs/security/threat-model-odd-00.md` — amenaza 6, riesgo residual medio

### Veredicto

`PASS_CONDICIONAL` — Puntos frágiles identificados y documentados.

---

## 13. Viscosidad

### Hallazgo

No se identificó viscosidad arquitectónica significativa. Las capas están débilmente acopladas y el contrato semántico permite cambios de transporte sin afectar al SDK.

### Veredicto

`PASS` — Baja viscosidad.

---

## 14. Movilidad

### Hallazgo

El SDK puede moverse entre Node.js y Bun sin cambios (demostrado en POCs). El contrato semántico permite migrar a JSON-RPC 2.0 en el futuro.

### Veredicto

`PASS` — Alta movilidad.

---

## 15. Coste de integración

### Hallazgo

El coste de integración para un desarrollador de extensiones es bajo: solo depende de `pi-ext-sdk`, no necesita wasm-bindgen directamente. El host TypeScript necesita implementar `__host.callHost` y los adaptadores UI.

### Veredicto

`PASS` — Coste de integración bajo para el desarrollador de extensiones.

---

## 16. Dependencias innecesarias

### Hallazgo

No se introdujeron dependencias innecesarias. wasm-bindgen y wasm-bindgen-futures son esenciales. No se usó Wasmtime, Wasmer, gRPC, Protobuf ni JSON-RPC como transporte interno de WASM.

### Veredicto

`PASS` — Sin dependencias innecesarias.

---

## Decisiones irreversibles o costosas de modificar

| Decisión | Costo de modificación | Recomendación |
|----------|----------------------|---------------|
| Target `wasm32-unknown-unknown` | Alto (requiere recompilación de todas las extensiones) | Mantener para ODD-01 |
| Un Worker por extensión | Medio (cambiaría el modelo de aislamiento) | Mantener, documentar alternativas |
| Contrato semántico versionado | Bajo (solo requiere nuevo semver) | Mantener semver estricto |
| Codificación `s1-<hex>.json` para Settings | Medio (requiere migración de archivos existentes) | Mantener, documentar |
| `__host.callHost` como único canal WASM→Host | Alto (cambiaría la ABI de WASM) | Mantener para ODD-01 |

---

## Problemas identificados y recomendaciones para ODD-01

| # | Problema | Severidad | Recomendación |
|---|----------|-----------|---------------|
| 1 | Consumidor en crate separado no demostrado | Media | Demostrar cross-crate wasm-bindgen en ODD-01 |
| 2 | Renderizadores UI definitivos no implementados | Media | Implementar renderizadores Pi TUI y GPUI en ODD-01 |
| 3 | Límites de memoria lineal WASM no implementados | Alta | Implementar límites y supervisión del host en ODD-01 |
| 4 | Validación de versión en el loader no demostrada | Media | Implementar validación de versión en ODD-01 |
| 5 | Detección de versión de Pi en runtime no implementada | Baja | Añadir comprobación de versión en ODD-01 |
| 6 | Código JS generado de wasm-bindgen requiere inspección por build | Baja | Automatizar inspección en CI |

---

## Veredicto final de la revisión

`APROBADO_CON_OBSERVACIONES` — La arquitectura de ODD-00 es sólida, bien documentada y verificable experimentalmente. Los problemas identificados son de implementación (no de diseño) y pueden resolverse en ODD-01 sin reabrir las decisiones arquitectónicas tomadas.

## Próximos pasos para ODD-01

1. Implementar límites de memoria lineal WASM (problema 3, alta prioridad).
2. Demostrar consumidor en crate separado (problema 1).
3. Implementar renderizadores UI definitivos (problema 2).
4. Añadir validación de versión en el loader (problema 4).
