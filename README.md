# ChessTopia

A daily chess gym for your phone: puzzles at your level, bots with real personalities, and a rating that counts.

- **Puzzles.** More than 48,000 from Lichess, served at your level. Rated ones are timed: beat the target for extra points, or take your time for fewer. Also drills by theme, a three-minute rush, and a missed pile that comes back after 1, 3, 7 and 21 days.
- **Bots.** 37 opponents, nearly all of them ordinary people with day jobs, grouped by strength, with several styles at each level: attackers, turtles, traders, tricksters and all-rounders. They play like people, because their moves come from [Maia-3](https://github.com/CSSLab/maia3), a network trained on human games. They also talk a lot of rubbish. Their ratings are [measured](docs/bot-ratings.md), not guessed.
- **Fair ratings.** Separate Glicko-2 ratings for hyperbullet, bullet, blitz, rapid, classical, Chess960 and puzzles. You see what a win, draw or loss is worth before you start.
- **Look back and plan.** Left and right arrow keys step through the moves on any board. Right-click and drag to draw arrows.
- **Any clock, or none.** From 15 seconds each to no timer at all, in standard chess or Chess960 with full castling.
- **Practice games.** Take backs, evaluation bar, suggestion and threat arrows, move feedback, hints and engine lines, each on its own switch. They never touch your rating.
- **Review.** An overview with accuracy, a count of every kind of move from brilliant (!!) and best (a star) to blunder (??), and a rough game rating for both sides. Then an evaluation bar, engine lines and the opening's name, and your mistakes become puzzles.
- **Highs and lows.** Every rating shows where you are now, your peak, where you started and your lowest. Start any of them over from a level you choose.
- **Looks.** Light, dark or the same as your device, with 12 boards, 6 piece sets, 8 piece colours and 6 rooms in any mix.
- **Offline.** After the first visit it works without signal. Add it to your home screen.

Everything you do is stored in your browser, and online too if you host it with syncing. Save a backup under Style.

## Run it

```sh
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # static site in dist/
```

It needs no server and no keys. To play on several devices behind a password, see [docs/hosting.md](docs/hosting.md).

## Scripts

| Command                                                                   | What it does                                                                                        |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `zstd -dc lichess_db_puzzle.csv.zst \| npx tsx scripts/import-puzzles.ts` | Rebuilds `public/puzzles` from the [Lichess puzzle database](https://database.lichess.org/#puzzles) |
| `npx tsx scripts/build-openings.ts openings.json`                         | Rebuilds `public/openings.json` from a list of named openings                                       |
| `npx tsx scripts/calibrate.ts 10 games.jsonl`                             | Plays bots against each other for 10 minutes and measures them                                      |

When you change the engine or anything in `public/` that keeps its name, bump `CACHE` in `public/sw.js`.

## Credits and licences

ChessTopia's own code is MIT (see `LICENSE`). It ships with:

- [Stockfish.js 19](https://github.com/nmrugg/stockfish.js), GPL-3.0, unmodified in `public/engine` and run as a separate worker. Its licence is in the same folder.
- [Maia-3 5M](https://github.com/CSSLab/maia3), treated as AGPL-3.0, shrunk to 8-bit weights in `public/maia`. Details, licence and citation are in the same folder.
- [ONNX Runtime Web](https://github.com/microsoft/onnxruntime), MIT, which runs Maia in the browser.
- Neon and Tokens use piece outlines by Colin M.L. Burnett, BSD licence. The other sets are original.
- Opening names from the [Lichess openings table](https://github.com/lichess-org/chess-openings), CC0.
- [chess.js](https://github.com/jhlywa/chess.js) for the rules, BSD-2-Clause.
- Bricolage Grotesque and Instrument Sans, SIL Open Font License.
