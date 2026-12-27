/**
 * Worker thread para el POC de aislamiento WASM (Track B).
 * Compatible con Node.js (worker_threads) y Bun.
 *
 * Responsabilidades:
 * 1. Recibir los bytes del módulo WASM del host principal (vía workerData).
 * 2. Configurar `globalThis.__host.callHost` que se comunica con el host
 *    principal vía `parentPort` (MessagePort).
 * 3. Instanciar el módulo WASM con wasm-bindgen (`initSync`).
 * 4. Escuchar comandos del host: `run_consumer` o `infinite_loop`.
 * 5. Ejecutar la función solicitada y reportar el resultado.
 *
 * El módulo WASM nunca tiene acceso directo al host principal; toda la
 * interacción pasa por __host.callHost → parentPort → host principal.
 */

import { initSync, run_consumer, infinite_loop } from "./sdk_bg.js";

// Node.js worker_threads: parentPort y workerData vienen del módulo
// Bun también los expone como globales o vía bun:worker
let parentPort, workerData;
try {
  ({ parentPort, workerData } = await import("worker_threads"));
} catch {
  // Bun: ya están disponibles como globales
}

// ---------------------------------------------------------------------------
// Canal de comunicación bidireccional con el host principal
// ---------------------------------------------------------------------------

const pendingCalls = new Map();
let callId = 0;

// El host WASM espera __host.callHost(method, args) → Promise<string>.
// Aquí lo conectamos a parentPort para hablar con el hilo principal.
globalThis.__host = {
  callHost: (method, args) => {
    const id = ++callId;
    return new Promise((resolve, reject) => {
      pendingCalls.set(id, { resolve, reject });
      parentPort.postMessage({ type: "callHost", id, method, args });
    });
  },
};

// El host principal responde con { type: "callHostResponse", id, result }.
// Usar addEventListener (compatible con Node worker_threads y Bun).
parentPort.addEventListener("message", (event) => {
  const msg = event.data;
  if (msg.type === "callHostResponse") {
    const pending = pendingCalls.get(msg.id);
    if (pending) {
      pending.resolve(msg.result);
      pendingCalls.delete(msg.id);
    }
  }
});

// ---------------------------------------------------------------------------
// Inicializar wasm-bindgen con el módulo WASM recibido
// ---------------------------------------------------------------------------

const wasmBytes = workerData.wasmBytes;
initSync(wasmBytes);

// ---------------------------------------------------------------------------
// Escuchar comandos del host principal
// ---------------------------------------------------------------------------

parentPort.addEventListener("message", async (event) => {
  const msg = event.data;
  if (msg.type === "run") {
    try {
      switch (msg.command) {
        case "run_consumer": {
          const result = await run_consumer();
          parentPort.postMessage({
            type: "result",
            command: "run_consumer",
            success: true,
            result,
          });
          break;
        }
        case "infinite_loop": {
          infinite_loop();
          // Nunca llega aquí (bucle infinito)
          break;
        }
        default: {
          parentPort.postMessage({
            type: "error",
            command: msg.command,
            error: `comando desconocido: ${msg.command}`,
          });
        }
      }
    } catch (err) {
      parentPort.postMessage({
        type: "error",
        command: msg.command,
        error: err?.message ?? String(err),
      });
    }
  }
});
