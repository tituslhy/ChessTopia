import { readFile } from "node:fs/promises";
import * as ort from "onnxruntime-web/wasm";
import { MAIA_MODEL, type Maia } from "../src/lib/maia";
import { runMaia } from "../src/lib/maia-run";

/** The same network the browser runs, for the scripts and tests. */
export async function loadMaia(): Promise<Maia> {
  ort.env.wasm.numThreads = 1;
  return runMaia(ort, await readFile(`public${MAIA_MODEL}`));
}
