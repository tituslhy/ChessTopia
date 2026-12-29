# How the bots got their ratings

A bot's rating decides how much you win or lose against it, so a made-up number would make your own rating made up too. These were measured on 29 December 2026.

## How a bot picks a move

1. **Openings.** For up to eight moves each, it follows what people of its level played in 286,853 Lichess games, leaning towards moves that suit its style.
2. **Thinking.** After that, Stockfish scores the possible moves. The bot then picks one at random, but not evenly. Moves that give a lot away are less likely, and the stronger the bot, the less likely they get.
3. **Instincts.** Stockfish only knows what a move costs, not whether anyone would play it. So each move is also pulled up or down by the habits people share, such as taking back, castling, and not sending a developed piece home. The size of each pull was fitted to 9,036 positions from Lichess games.
4. **Taste.** Attackers like checks, turtles like staying home, and so on.

The instincts were added because the first version played odd moves. On those same positions, this is how the new bots compare with the old ones and with people. Dex is shown against players rated about 1400.

|                                                                                 | Old Dex | New Dex | People |
| ------------------------------------------------------------------------------- | ------- | ------- | ------ |
| Quietly sends a piece back to the first rank in the opening or early middlegame | 2.0%    | 0.7%    | 0.4%   |
| Typical chance given to the move the person really played                       | 8.0%    | 11.0%   |        |

## Method

1. Bots played each other and eight strength-limited versions of Stockfish, set from 1320 to 2800 with its `UCI_Elo` option.
2. A maximum-likelihood fit over all 937 games put every bot on Stockfish's scale.
3. The result was rounded to the nearest 50. The Kraken is the exception, as explained below.

Run it again with `npx tsx scripts/calibrate.ts 10 games.jsonl`. Do that whenever you change how a bot plays.

## Results

The ± is a 95% range from the fit.

| Bot             | Style       | Listed | Measured     | Games |
| --------------- | ----------- | ------ | ------------ | ----- |
| Pip             | Trickster   | 500    | 519 ± 118    | 70    |
| Shelly          | Turtle      | 500    | 523 ± 108    | 73    |
| Rocket          | Attacker    | 750    | 772 ± 90     | 92    |
| Mabel           | Trader      | 950    | 966 ± 78     | 112   |
| Bruno           | Turtle      | 1050   | 1047 ± 80    | 116   |
| Ziggy           | Trickster   | 1100   | 1101 ± 75    | 125   |
| Blaze           | Attacker    | 1250   | 1270 ± 65    | 131   |
| Olive           | All-rounder | 1300   | 1315 ± 67    | 125   |
| Mortimer        | Turtle      | 1400   | 1405 ± 77    | 86    |
| Dex             | Attacker    | 1400   | 1414 ± 76    | 101   |
| Saffron         | All-rounder | 1750   | 1731 ± 103   | 69    |
| Viktor          | Trader      | 2000   | 1981 ± 80    | 91    |
| Nix             | Trickster   | 2050   | 2035 ± 84    | 82    |
| Nadia           | Attacker    | 2100   | 2108 ± 80    | 86    |
| Professor Quill | All-rounder | 2500   | 2512 ± 103   | 75    |
| Sir Aldous      | Turtle      | 2700   | 2701 ± 92    | 73    |
| The Baroness    | Attacker    | 2850   | 2832 ± 91    | 88    |
| The Kraken      | All-rounder | 3200   | not measured | 1     |

## What to trust

- **The Kraken's 3200 is an estimate.** It is slow to test, and at that level nearly every opponent is too weak to tell us anything.
- **Below 1320 the scale is stretched.** Stockfish's own levels stop there, so the weaker bots are placed by how they score against each other and the bottom level.
- **It is not chess.com's scale.** Every site has its own pool of players. Compare your ChessTopia rating with itself over time, not with your chess.com number.

## Do the styles show?

Yes. These are averages over each side's first 30 moves in the same games.

| Style       | Castled | Checks | Quiet moves into your half | Even piece trades |
| ----------- | ------- | ------ | -------------------------- | ----------------- |
| Attacker    | 59%     | 3.5    | 18%                        | 0.86              |
| Turtle      | 57%     | 0.9    | 6%                         | 0.69              |
| Trader      | 56%     | 1.7    | 11%                        | 1.26              |
| Trickster   | 35%     | 2.6    | 16%                        | 0.63              |
| All-rounder | 64%     | 1.5    | 10%                        | 0.86              |

Checks are per 30 moves. Even trades count only captures of the same kind of piece, such as rook for rook.
