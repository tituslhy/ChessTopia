# ChessTopia

Practice against nine illustrated chess rivals and solve 24,000 tactics. The app runs in the browser, with ratings, settings, unfinished games and puzzle history stored locally for each browser and site.

## Running locally

Use Node.js 22.12 or newer. Install dependencies with `npm ci`, then start development with `npm run dev` at [127.0.0.1:52864](http://127.0.0.1:52864/).

For daily play, run `npm run build` once and `npm run preview` to open [ChessTopia on port 42864](http://127.0.0.1:42864/). These fixed ports keep the offline app separate from other local projects.

For offline use, run `npm run build` and serve the contents of `dist/` at the root of an HTTPS site. `npm run preview` serves the build on localhost. The production build caches the app, engine, puzzle set, artwork and fonts. Open the profile and wait for **Ready for offline play** before disconnecting. On a phone, open the HTTPS site and add it to the home screen. Open the installed app once online to let it prepare its own cache.

Progress is local to the browser and origin. Switching devices, changing the site's port or clearing site data can leave you without your previous progress.

## Playing and learning

- Choose **Change bot** to pick an opponent and change its strength. **Match my rating** gives the bot your rating for the selected time format, within the 400–2400 range. Attacking bots favor threats, defensive bots favor king safety and exchanges, tricky bots look for forks and checks, and balanced bots have no extra style preference.
- Choose **Game settings** to enable hints and takebacks for unrated practice. Tap two squares or drag to move. Switching sections or hiding the page pauses your game.
- **New game** saves a match in progress once a move has been made. Open **Saved** in setup to resume it, including the original clocks and settings. Only finished games affect ratings.
- Use **←** and **→** or tap a move to replay the board. The live clock keeps running unless paused. **End** or **Back to game** returns to the latest position. Use **Undo** to take back your turn in practice.
- Choose **Game review** after a match or open a game from **Progress**. A short local Stockfish search marks your inaccuracies (?!), mistakes (?) and blunders (??). Jump between them to see possible replies and a suggested move in green. Scores are from your side, with positive values favoring you. Short searches can miss tactics.
- Choose **Practice mistakes** after a loss or select a saved result in **Puzzles → My losses**. Stockfish turns the moves it flags into one-move puzzles, starting with the most costly mistakes. Try a better move, then step through the suggested continuation. These drills are unrated and leave your current puzzle intact. A loss with no flagged moves produces no puzzles.
- Make a move while the bot thinks to queue one premove. The red squares show what you queued. Press Escape or click the board to clear it. If the move is legal after the reply, it plays after 0.1 seconds. Otherwise you can choose another move.
- Right-drag or Shift-drag between squares to draw an arrow, or right-click one square to circle it. Repeat to remove a mark. A left click or Escape clears the annotations.
- Use the filter icon in **Puzzles** to change difficulty, choose a motif or revisit misses. Only the first attempt affects your rating. Wrong moves, hints and revealed solutions count as misses. Replays are for practice.
- Use the palette to mix eight board themes and three piece sets. Change your name and avatar in your profile.

## Ratings

Bullet, Blitz, Rapid, Classical, Untimed and Puzzles each start at 1200. Timed games use starting seconds plus 40 times the increment. The cutoffs for Blitz, Rapid and Classical are 180, 600 and 1800 seconds respectively.

The rating change is 32 times the difference between the actual score and the Elo expected score, rounded to the nearest integer. Decisive results always move the rating by at least one point. At equal ratings a win adds 16 and a loss subtracts 16. These are local practice estimates.

Rated puzzles have a soft time target based on difficulty and solution length. A one-move 1200 puzzle starts at 20 seconds. Each additional player move adds 10 seconds, with a 5-second adjustment per 250 rating points and a minimum of 15 seconds. Automatic replies and time away from the puzzle screen pause the timer. Solving in half the target time earns a 25% bonus. At the target you get the base gain. At twice the target or later you still earn half, rounded to at least one point. Miss penalties are independent of speed.

Each format retains lifetime totals and the latest 250 results. Progress displays up to 40 recent results per format.

## How bot strength works

Maia-3 5M predicts human choices at the selected rating and clock speed. The bot's style adjusts those probabilities. Stockfish checks up to eight candidates before the bot samples a reply. Both engines run locally. The selected strength stays fixed regardless of your results. Hints and review search the entire position. If Maia cannot load, you can retry or complete that game as unrated Stockfish practice.

Bots vary their [thinking time](src/pace.ts) by time control, game phase and clock pressure. The timing estimates use clock annotations from the November 2025 Lichess sample. Forced moves and recaptures are faster. The simulated delay is capped at 12 seconds for timed games and 7 seconds for untimed games.

Bots take immediate mate and play forced moves directly. Otherwise Stockfish compares the candidates at the same completed depth, up to six plies, within 90 ms for Bullet or 250 ms for slower formats. The budget shrinks when time is low. When there is too little time or no complete set of scores, a one-reply material check takes over.

The bot excludes moves that lose 250 centipawns or more at 400, tightening to 140 at 2400. A move that hangs at least a minor piece needs to stay within 60 centipawns of the best candidate. Legal recaptures count toward the material calculation. This lets bots play sacrifices when Stockfish sees compensation. Short searches can still misjudge longer tactics. The thresholds are design choices that can raise playing strength, particularly at beginner levels.

The [hybrid calibration](data/hybrid.mjs) used 1,980 positions from the sample below, 60 per rating and speed band. The fit included 1,693 cases where the human chose a shortlisted move losing less than 250 centipawns. It estimates how much to reduce a move's probability for each pawn of evaluation lost. The fitted coefficients were 0.12, 0.19, 0.15 and 0.06 for the four groups below 1000, 1000–1599, 1600–1999 and 2000+. The app interpolates between groups. These are in-sample move preferences, not measured win rates.

To reproduce the fit, run the two data commands in [calibrate.py](data/calibrate.py) with the extra argument `--hybrid`, saving the workbook output as `lower.json` and the PGN output as `upper.json`. Then run `node --experimental-strip-types data/hybrid.mjs lower.json upper.json` from the project root. The PGN prefix ends inside a compressed stream, so the decompressor reports a premature end after emitting the available data.

[The calibration script](data/calibrate.py) fits the distribution of human decisions by minimizing the negative log probability of the observed move. The [fitted parameters](data/sampling.json) cover 21,039 positions across 11 rating bands and three clock speeds. Each pair gives the number of positions and the fitted temperature. The app smooths adjacent bands by sample size, giving the central band double weight, then interpolates between them. Classical and Untimed use Rapid.

- The bands centered on 400 through 1800 use 15,362 positions from the Live Chess games in [Durge et al., The Art of Thinking in 64 Squares, 2025](https://doi.org/10.17632/m2wxzmhv6s.1). The source is a convenience sample of Chess.com accounts. Time controls are computed from clock settings.
- The bands centered on 2000 through 2400 use 5,677 positions from the start of the November 2025 [Lichess rated game archive](https://database.lichess.org/). The two platforms have different rating pools. The highest Rapid band has just 99 positions.
- The model predicts choices, including mistakes. It uses a repeated current board in place of move history. It cannot capture every player's habits or time pressure. Matching these move distributions does not establish an equivalent head-to-head rating.

Personality shifts probability within groups of moves whose predicted popularity differs by at most a factor of about five. [The style fit](data/styles.mjs) targets a mean total variation distance of 0.05 from Balanced on 300 Rapid positions, 100 each in the 800, 1200 and 1800 bands. Measured distances on that sample were 0.053 for Attacking, 0.049 for Defensive and 0.047 for Tricky. These describe changes in move preferences, not win rates.

## Sources

- [chess.js](https://github.com/jhlywa/chess.js) handles legal moves and positions.
- [Maia-3](https://github.com/CSSLab/maia3) by Monroe et al., [Chessformer, ICLR 2026](https://openreview.net/forum?id=2ltBRzEHyd), runs through ONNX Runtime Web. See [model and source details](public/engine-source.txt) and [the model's AGPLv3 license](public/maia3-license.txt).
- [Stockfish.js](https://github.com/nmrugg/stockfish.js) runs in a local worker. See [source information](public/engine-source.txt) and the GPL license copied by [the engine setup script](scripts/engine-assets.mjs). When the worker is unavailable the app can use a simpler local move evaluator.
- The [Lichess puzzle database](https://database.lichess.org/#puzzles) is CC0. [The selection script](data/select_puzzles.py) documents how to refresh the bundled collection.
- The app uses Instrument Sans, Bricolage Grotesque and Lucide icons. Bot portraits were generated for ChessTopia.
