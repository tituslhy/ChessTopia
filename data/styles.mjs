// Pipe calibrate.py archive.zip --styles into node --experimental-strip-types data/styles.mjs
// Find a per-style multiplier that shifts ~5% of move probability on average.
import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm'
import { tokens, moveWeights, styleBias, temperature } from '../src/maia.ts'

env.wasm.numThreads = 1
const model = await InferenceSession.create(readFileSync('public/maia3-5m.fp16.onnx'), {
  executionProviders: ['wasm'],
  graphOptimizationLevel: 'basic',
})
const styles = ['Defensive', 'Attacking', 'Tricky']
const rows = JSON.parse(readFileSync(0, 'utf8'))
const totals = styles.map(() => new Float64Array(41))
for (const [rating, fen] of rows) {
  const board = new Chess(fen)
  const moves = board.moves({ verbose: true })
  const elo = new Tensor('float32', Float32Array.of(rating), [1])
  const scores = (
    await model.run(
      {
        tokens: new Tensor('float32', tokens(board), [1, 64, 12]),
        elo_self: elo,
        elo_oppo: elo,
      },
      ['logits_move'],
    )
  ).logits_move.data
  const temp = temperature(rating, 'Rapid')
  const raw = moveWeights(moves, scores, temp, () => 0)
  const sum = raw.reduce((a, b) => a + b)
  const positions = moves.map((m) => new Chess(m.after))
  for (const [i, style] of styles.entries()) {
    const bias = new Map(moves.map((m, j) => [m, styleBias(m, style, positions[j])]))
    for (let k = 1; k <= 40; ++k) {
      const adjusted = moveWeights(moves, scores, temp, (m) => (bias.get(m) * k) / 10)
      totals[i][k] += adjusted.reduce((a, b, j) => a + Math.abs(b - raw[j]), 0) / (2 * sum * rows.length)
    }
  }
}
for (const [i, style] of styles.entries()) {
  const k = totals[i].reduce(
    (best, x, j) => (Math.abs(x - 0.05) < Math.abs(totals[i][best] - 0.05) ? j : best),
    0,
  )
  console.log(style, k / 10, totals[i][k])
}
