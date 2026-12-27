/* tslint:disable */
/* eslint-disable */

/**
 * Contexto de la extensión. Punto de entrada del consumidor.
 */
export class PiContext {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Llama al host de forma asíncrona.
     *
     * El host expone `__host.callHost(method, args)` que devuelve una Promise.
     * Internamente usamos `wasm-bindgen-futures` (`JsFuture`) para convertirla
     * en un `Future` de Rust y hacer `.await`, sin que el consumidor lo sepa.
     */
    call_host(method: string, args: string): Promise<string>;
    constructor();
}

/**
 * Punto de entrada exportado al host TypeScript.
 * Deleg en `consumer::run` (la extensión de usuario).
 */
export function run_consumer(): Promise<string>;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_picontext_free: (a: number, b: number) => void;
    readonly picontext_call_host: (a: number, b: number, c: number, d: number, e: number) => any;
    readonly picontext_new: () => number;
    readonly run_consumer: () => any;
    readonly wasm_bindgen_ec2d6864691f0fd1___convert__closures_____invoke___js_sys_774ef2df50cf9b61___Function_fn_wasm_bindgen_ec2d6864691f0fd1___JsValue_____wasm_bindgen_ec2d6864691f0fd1___sys__Undefined___js_sys_774ef2df50cf9b61___Function_fn_wasm_bindgen_ec2d6864691f0fd1___JsValue_____wasm_bindgen_ec2d6864691f0fd1___sys__Undefined_______true_: (a: number, b: number, c: any, d: any) => void;
    readonly wasm_bindgen_ec2d6864691f0fd1___convert__closures_____invoke___wasm_bindgen_ec2d6864691f0fd1___JsValue__core_6a51abefd5362b2___result__Result_____wasm_bindgen_ec2d6864691f0fd1___JsError___true_: (a: number, b: number, c: any) => [number, number];
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_destroy_closure: (a: number, b: number) => void;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
