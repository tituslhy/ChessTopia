// Run with node --experimental-strip-types data/hybrid.mjs lower.json upper.json
// The two inputs are calibrate.py --hybrid output for the workbook and PGN slice.
import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import stockfish from 'stockfish'
import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm'
import { tokens, moveWeights, temperature } from '../src/maia.ts'
import { Variations, searchCommand, shortlist } from '../src/evaluation.ts'

env.wasm.numThreads = 1
const model = await InferenceSession.create(readFileSync('public/maia3-5m.fp16.onnx'), {
  executionProviders: ['wasm'],
  graphOptimizationLevel: 'basic',
})
const sf = stockfish('lite-single')
sf.processCommand('uci')

function evaluate(fen, moves) {
  return new Promise((resolve, reject) => {
    const pv = new Variations(moves, moves.length)
    const timeout = setTimeout(() => reject(Error('No evaluation')), 5000)
    sf.listener = (message) => {
      pv.read(message)
      if (message.startsWith('bestmove ')) {
        clearTimeout(timeout)
        if (!pv.lines.length) return reject(Error('No complete variation set'))
        resolve(pv.lines)
      }
    }
    sf.processCommand('setoption name MultiPV value ' + moves.length)
    sf.processCommand('position fen ' + fen)
    sf.processCommand(searchCommand(6, 250, moves))
  })
}
const groups = new Map()
let total = 0
for (const file of process.argv.slice(2)) {
  for (const [rating, pool, fen, actual] of JSON.parse(readFileSync(file, 'utf8'))) {
    total++
    const chess = new Chess(fen)
    const moves = chess.moves({ verbose: true })
    const elo = new Tensor('float32', Float32Array.of(rating), [1])
    const result = await model.run(
      {
        tokens: new Tensor('float32', tokens(chess), [1, 64, 12]),
        elo_self: elo,
        elo_oppo: elo,
      },
      ['logits_move'],
    )
    const weights = moveWeights(moves, result.logits_move.data, temperature(rating, pool), () => 0)
    const choices = shortlist(moves, weights)
    const played = choices.findIndex((c) => c.move.lan === actual)
    if (played < 0) continue
    const lines = await evaluate(
      fen,
      choices.map((c) => c.move),
    )
    const loss = choices.map((c) => lines[0].score - lines.find((l) => l.move.lan === c.move.lan).score)
    // Fit the residual score preference only on ordinary mistakes. Extreme
    // losses and mates are handled by separate safety rules during play.
    if (loss[played] >= 250) continue
    const band = rating < 1000 ? 400 : rating < 1600 ? 1000 : rating < 2000 ? 1600 : 2000
    const group = groups.get(band) ?? { count: 0, errors: new Float64Array(81) }
    group.count++
    for (let k = 0; k < group.errors.length; k++) {
      const coefficient = k / 100
      const p = choices.map(({ weight }, i) =>
        loss[i] >= 250 ? 0 : weight * Math.exp((-coefficient * loss[i]) / 100),
      )
      group.errors[k] -= Math.log(p[played] / p.reduce((a, b) => a + b))
    }
    groups.set(band, group)
  }
}
console.log('Positions:', total)
for (const [band, { count, errors }] of groups) {
  const min = Math.min(...errors)
  console.log(band, count, errors.indexOf(min) / 100, 'nats per move', errors[0] / count, min / count)
}
sf.processCommand('quit')
