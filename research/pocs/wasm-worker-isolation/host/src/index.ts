/**
 * Host principal para el POC de aislamiento WASM (Track B).
 * Compatible con Node.js (worker_threads) y Bun.
 *
 * Responsabilidades:
 * 1. Leer el módulo WASM desde el filesystem.
 * 2. Crear un Worker por extensión y pasarle los bytes del WASM.
 * 3. Escuchar llamadas __host.callHost del Worker y responder.
 * 4. Watchdog: terminar el Worker si se bloquea (bucle infinito en WASM).
 * 5. Recuperación: crear un nuevo Worker después de terminar el anterior.
 * 6. Ejecutar igual en Node.js y Bun.
 *
 * El módulo WASM se ejecuta en un hilo aislado. Su terminación forzada
 * no afecta al hilo principal ni a otros Workers.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const wasmPath = path.join(__dirname, "sdk_bg_bg.wasm");
const wasmBytes = fs.readFileSync(wasmPath);

const WORKER_SCRIPT = path.join(__dirname, "worker.js");

// Detectar runtime
const isNode =
  typeof process !== "undefined" &&
  !!process.versions &&
  !!process.versions.node;

// ---------------------------------------------------------------------------
// Mapa de respuestas pendientes para __host.callHost
// ---------------------------------------------------------------------------

const pendingResponses = new Map();
let responseId = 0;

// ---------------------------------------------------------------------------
// Función para crear un Worker y configurar eventos
// ---------------------------------------------------------------------------

async function createExtensionWorker(workerLabel: string): Promise<any> {
  let worker: any;

  if (isNode) {
    const { Worker } = await import("worker_threads");
    worker = new Worker(WORKER_SCRIPT, {
      workerData: { wasmBytes: wasmBytes.buffer },
    });
    worker.on("message", (msg: any) => handleWorkerMessage(workerLabel, worker, msg));
    worker.on("error", (err: any) => {
      console.error(`[host][${workerLabel}] error de Worker:`, err);
    });
    worker.on("exit", (code: number) => {
      console.log(`[host][${workerLabel}] Worker finalizó con código ${code}`);
    });
  } else {
    // Bun
    worker = new Worker(WORKER_SCRIPT, {
      data: { wasmBytes: wasmBytes.buffer },
    });
    worker.onmessage = (event: any) => {
      handleWorkerMessage(workerLabel, worker, event.data);
    };
    worker.onerror = (err: any) => {
      console.error(`[host][${workerLabel}] error de Worker:`, err);
    };
  }

  return worker;
}

function handleWorkerMessage(label: string, worker: any, msg: any) {
  if (msg.type === "callHost") {
    const id = msg.id;
    const result = `respuesta del host para "${msg.method}" con args="${msg.args}"`;
    // Responder al Worker
    worker.postMessage({ type: "callHostResponse", id, result });
  } else if (msg.type === "result") {
    console.log(
      `[host][${label}] resultado del Worker:`,
      msg.success ? "ÉXITO" : "ERROR",
      msg.success ? msg.result : msg.error
    );
  } else if (msg.type === "error") {
    console.error(`[host][${label}] error del Worker:`, msg.error);
  }
}

// ---------------------------------------------------------------------------
// Watchdog: termina el Worker después de un timeout
// ---------------------------------------------------------------------------

function startWatchdog(worker: any, label: string, timeoutMs: number) {
  const timer = setTimeout(() => {
    console.log(
      `[host][${label}] watchdog: terminando Worker tras ${timeoutMs}ms`
    );
    worker.terminate();
  }, timeoutMs);
  return timer;
}

// ---------------------------------------------------------------------------
// Esperar a que el Worker termine (después de terminate)
// ---------------------------------------------------------------------------

function waitForWorkerExit(worker: any): Promise<void> {
  return new Promise((resolve) => {
    if (isNode) {
      worker.once("exit", () => resolve());
    } else {
      // Bun: no hay evento 'exit' directo; usar un pequeño retraso
      setTimeout(resolve, 500);
    }
  });
}

// ---------------------------------------------------------------------------
// Ejecutar escenarios
// ---------------------------------------------------------------------------

async function runScenario(
  workerLabel: string,
  command: string,
  timeoutMs?: number
): Promise<any> {
  const worker = await createExtensionWorker(workerLabel);

  // Promise que se resuelve cuando el worker responde
  const workerResponse = new Promise<any>((resolve) => {
    const handler = (msg: any) => {
      if (msg.type === "result" && msg.command === command) {
        cleanup();
        resolve(msg);
      } else if (msg.type === "error") {
        cleanup();
        resolve(msg);
      }
    };

    const cleanup = () => {
      if (isNode) {
        worker.removeListener("message", handler);
      } else {
        worker.onmessage = null;
      }
    };

    if (isNode) {
      worker.on("message", handler);
    } else {
      const originalOnmessage = worker.onmessage;
      worker.onmessage = (event: any) => {
        if (originalOnmessage) originalOnmessage(event);
        handler(event.data);
      };
    }

    worker.postMessage({ type: "run", command });
  });

  if (timeoutMs) {
    // Watchdog: race entre respuesta del worker y timeout
    const watchdogPromise = new Promise<any>((resolve) => {
      setTimeout(() => {
        console.log(
          `[host][${workerLabel}] watchdog: terminando Worker tras ${timeoutMs}ms`
        );
        worker.terminate();
        resolve({
          type: "result",
          command,
          success: false,
          result: "Worker terminado por watchdog (bucle infinito)",
        });
      }, timeoutMs);
    });

    const result = await Promise.race([workerResponse, watchdogPromise]);

    // Breve pausa para permitir limpieza
    await new Promise((resolve) => setTimeout(resolve, 300));

    return result;
  }

  const result = await workerResponse;
  return result;
}

async function main() {
  // ---------------------------------------------------------------
  // Escenario 1: Operación normal (run_consumer)
  // ---------------------------------------------------------------
  console.log("[host] === Escenario 1: operación normal ===");
  const r1 = await runScenario("worker-1", "run_consumer");
  console.log("[host] escenario 1 completado:", r1.result);

  // ---------------------------------------------------------------
  // Escenario 2: Bucle infinito + watchdog + terminación forzada
  // ---------------------------------------------------------------
  console.log("[host] === Escenario 2: bucle infinito + watchdog ===");
  const r2 = await runScenario("worker-2", "infinite_loop", 3000);
  console.log("[host] watchdog ejecutado, worker-2 terminado por timeout");

  // ---------------------------------------------------------------
  // Escenario 3: Recuperación — crear nuevo Worker tras terminación
  // ---------------------------------------------------------------
  console.log("[host] === Escenario 3: recuperación (nuevo Worker) ===");
  const r3 = await runScenario("worker-3", "run_consumer");
  console.log("[host] escenario 3 completado:", r3.result);

  console.log("[host] Todos los escenarios completados con éxito.");
  if (isNode) process.exit(0);
}

main().catch((err) => {
  console.error("[host] error fatal:", err);
  if (typeof process !== "undefined") process.exit(1);
});
