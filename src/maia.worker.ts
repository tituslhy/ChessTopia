import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm'
import runtime from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'

env.wasm.wasmPaths = { wasm: new URL(runtime, self.location.href).href }
env.wasm.numThreads = 1

const session = InferenceSession.create(import.meta.env.BASE_URL + 'maia3-5m.fp16.onnx', {
  executionProviders: ['wasm'],
  graphOptimizationLevel: 'basic',
})

self.onmessage = async ({ data: { id, input, rating } }) => {
  try {
    const engine = await session
    // Use the same peer strength as in calibration. The user's provisional
    // rating shouldn't secretly change the difficulty of a selected rival.
    const elo = new Tensor('float32', Float32Array.of(rating), [1])
    const result = await engine.run(
      {
        tokens: new Tensor('float32', input, [1, 64, 12]),
        elo_self: elo,
        elo_oppo: elo,
      },
      ['logits_move'],
    )
    self.postMessage({ id, scores: result.logits_move.data })
  } catch (error) {
    self.postMessage({ id, error: String(error) })
  }
}
