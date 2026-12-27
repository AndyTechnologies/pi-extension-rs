/**
 * Host TypeScript para el POC de wasm-bindgen (Track A).
 *
 * Responsabilidades:
 * 1. Definir el import del host `__host.callHost(method, args)` que devuelve
 *    una Promise.
 * 2. Cargar el módulo WASM (sdk + consumidor en un solo .wasm) desde el
 *    filesystem y compilarlo.
 * 3. Inicializar wasm-bindgen con ese módulo.
 * 4. Llamar a la función exportada del consumidor `run_consumer`.
 * 5. Ejecutar igual en Node.js y Bun.
 *
 * El módulo WASM nunca recibe referencias a objetos internos del host;
 * toda la interacción pasa por el import `__host.callHost` y la exportación
 * `run_consumer`.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { initSync, run_consumer } from "./sdk_bg.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// El host provee el import que el WASM espera: __host.callHost
// Devuelve una Promise (simula una llamada asíncrona al host de Pi).
globalThis.__host = {
  callHost: (method: string, args: string): Promise<string> => {
    console.log(
      `[host] __host.callHost(method="${method}", args="${args}")`
    );
    return Promise.resolve(
      `respuesta del host para "${method}" con args="${args}"`
    );
  },
};

async function main() {
  console.log("[host] cargando módulo WASM desde el filesystem...");

  const wasmPath = path.join(__dirname, "sdk_bg_bg.wasm");
  const wasmBytes = fs.readFileSync(wasmPath);

  console.log("[host] inicializando wasm-bindgen...");
  initSync(wasmBytes);

  console.log("[host] invocando run_consumer()...");
  const result = await run_consumer();

  console.log("[host] resultado del consumidor:", result);
  console.log("[host] POC completado con éxito.");
}

main().catch((err) => {
  console.error("[host] error:", err);
  process.exit(1);
});
