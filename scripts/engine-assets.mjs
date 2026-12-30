// The worker fetches its WASM sibling by substituting the script's extension.
// Keep both names intact in development and in the offline production build.
import { copyFileSync, mkdirSync } from 'node:fs'

mkdirSync('public/engine', { recursive: true })
for (const asset of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']) {
  copyFileSync(`node_modules/stockfish/bin/${asset}`, `public/engine/${asset}`)
}
copyFileSync('node_modules/stockfish/Copying.txt', 'public/engine/Copying.txt')
