import * as ort from "onnxruntime-web/wasm";
import wasm from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { MAIA_MODEL, type MaiaQuestion } from "./maia";
import { runMaia } from "./maia-run";

// One thread: more would need special server headers, and one answers quickly enough.
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { wasm };

const ready = fetch(MAIA_MODEL)
  .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("Maia is missing"))))
  .then((model) => runMaia(ort, new Uint8Array(model)));

self.onmessage = async ({ data }: MessageEvent<MaiaQuestion & { id: number }>) => {
  try {
    self.postMessage({ id: data.id, scores: await (await ready)(data) });
  } catch (e) {
    self.postMessage({ id: data.id, error: String(e) });
  }
};
