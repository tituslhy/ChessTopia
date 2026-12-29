# ChessTopia

A daily chess gym for your phone: puzzles at your level, bots with real personalities, and a rating that counts.

- **Puzzles.** More than 48,000 from Lichess, served at your level. Rated ones are timed: beat the target for extra points, or take your time for fewer. Also drills by theme, a three-minute rush, and a missed pile that comes back after 1, 3, 7 and 21 days.
- **Bots.** 18 opponents in five styles: attackers, turtles, traders, tricksters and all-rounders. They talk a lot of rubbish while they play. They follow the openings and habits of real Lichess players, and their ratings are [measured](docs/bot-ratings.md), not guessed.
- **Fair ratings.** Separate Glicko-2 ratings for bullet, blitz, rapid, classical and puzzles. You see what a win, draw or loss is worth before you start.
- **Look back and plan.** Left and right arrow keys step through the moves on any board. Right-click and drag to draw arrows.
- **Practice games.** Take backs, hints, a live evaluation and a coach, each on its own switch. They never touch your rating.
- **Review.** Stockfish finds your mistakes and turns them into puzzles.
- **Looks.** 12 boards, 6 piece sets, 8 piece colours and 6 rooms, in any mix.
- **Offline.** After the first visit it works without signal. Add it to your home screen.

Everything you do is stored in your browser. Save a backup under Style.

## Run it

```sh
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # static site in dist/
```

It is a static site, so any static host will do. No server and no keys.

## Scripts

| Command                                                                                                     | What it does                                                                                        |
| ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `zstd -dc lichess_db_puzzle.csv.zst \| npx tsx scripts/import-puzzles.ts`                                   | Rebuilds `public/puzzles` from the [Lichess puzzle database](https://database.lichess.org/#puzzles) |
| `zstd -dc lichess_db_standard_rated_2026-11.pgn.zst \| head -c 1000000000 \| npx tsx scripts/build-book.ts` | Rebuilds `public/book.json`, the bots' openings, from [Lichess games](https://database.lichess.org) |
| `npx tsx scripts/calibrate.ts 10 games.jsonl`                                                               | Plays bots against each other for 10 minutes and measures them                                      |

When you change the engine or anything in `public/` that keeps its name, bump `CACHE` in `public/sw.js`.

## Credits and licences

ChessTopia's own code is MIT (see `LICENSE`). It ships with:

- [Stockfish.js 19](https://github.com/nmrugg/stockfish.js), GPL-3.0, unmodified in `public/engine` and run as a separate worker. Its licence is in the same folder.
- Outlines of the Classic pieces by Colin M.L. Burnett, BSD licence. The other sets are original, though Neon and Tokens reuse those outlines.
- [chess.js](https://github.com/jhlywa/chess.js) for the rules, BSD-2-Clause.
- Bricolage Grotesque and Instrument Sans, SIL Open Font License.
