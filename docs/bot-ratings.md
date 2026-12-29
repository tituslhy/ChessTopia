# How the bots got their ratings

A bot's rating decides how much you win or lose against it, so a made-up number would make your own rating made up too. These were measured on 29 December 2026.

## How a bot picks a move

1. **What would a person do?** [Maia-3](https://github.com/CSSLab/maia3), a network trained on human games, looks at the last eight positions and says how likely a player of a given rating is to choose each move.
2. **Taste.** Attackers lean towards checks and pushing forward, turtles towards staying home, traders towards swaps, and so on.
3. **Care.** Bots from 1900 up also ask Stockfish what each likely move loses, and avoid the worst ones. The stronger the bot, the more it listens.
4. **A roll of the dice.** It picks one of the likely moves, favouring the likeliest, so no two games are the same.

The Kraken skips all this. It is plain Stockfish.

An earlier version used Stockfish with random mistakes, and it played moves no person would. On real Lichess positions, this is how often the bots now agree with the person who was playing:

| Bot    | Compared with players rated about | Bot's favourite is the move they played | Sends a piece home early | The players do |
| ------ | --------------------------------- | --------------------------------------- | ------------------------ | -------------- |
| Dex    | 1400                              | 48%                                     | 0.24%                    | 0.40%          |
| Raja   | 1800                              | 52%                                     | 0.07%                    | 0.20%          |
| Otto   | 1800                              | 54%                                     | 0.22%                    | 0.20%          |
| Viktor | 2000                              | 57%                                     | 0.69%                    | 0.20%          |

## Method

1. Bots played each other and eight strength-limited versions of Stockfish, set from 1320 to 2800 with its `UCI_Elo` option.
2. A maximum-likelihood fit over all 747 games put every bot on Stockfish's scale.
3. The result was rounded to the nearest 50.

Run it again with `npx tsx scripts/calibrate.ts 10 games.jsonl`. Do that whenever you change how a bot plays.

## Results

The ± is a 95% range from the fit.

| Bot             | Level         | Style       | Listed | Measured     | Games |
| --------------- | ------------- | ----------- | ------ | ------------ | ----- |
| Pip             | Just starting | Trickster   | 850    | 850 ± 163    | 30    |
| Rocket          | Just starting | Attacker    | 1000   | 979 ± 125    | 43    |
| Shelly          | Just starting | Turtle      | 1050   | 1051 ± 125   | 41    |
| Mabel           | Just starting | Trader      | 1150   | 1147 ± 105   | 55    |
| Ziggy           | Casual        | Trickster   | 1300   | 1308 ± 83    | 78    |
| Bruno           | Casual        | Turtle      | 1350   | 1346 ± 90    | 62    |
| Blaze           | Casual        | Attacker    | 1350   | 1353 ± 92    | 66    |
| Olive           | Casual        | All-rounder | 1350   | 1374 ± 92    | 59    |
| Gus             | Casual        | Trader      | 1400   | 1376 ± 86    | 67    |
| Dex             | Improving     | Attacker    | 1500   | 1503 ± 118   | 38    |
| Penny           | Improving     | Trader      | 1500   | 1512 ± 116   | 39    |
| Mortimer        | Improving     | Turtle      | 1550   | 1548 ± 106   | 48    |
| Juno            | Improving     | Trickster   | 1600   | 1588 ± 106   | 45    |
| Saffron         | Club players  | All-rounder | 1700   | 1716 ± 84    | 69    |
| Raja            | Club players  | Attacker    | 1700   | 1719 ± 95    | 52    |
| Greta           | Club players  | Turtle      | 1750   | 1731 ± 88    | 65    |
| Otto            | Club players  | Trader      | 1750   | 1743 ± 90    | 62    |
| Fig             | Club players  | Trickster   | 1750   | 1763 ± 99    | 50    |
| Nix             | Experts       | Trickster   | 1950   | 1935 ± 103   | 50    |
| Nadia           | Experts       | Attacker    | 2000   | 1987 ± 99    | 56    |
| Viktor          | Experts       | Trader      | 2000   | 2009 ± 96    | 58    |
| Ingrid          | Experts       | Turtle      | 2000   | 2011 ± 101   | 53    |
| Professor Quill | Masters       | All-rounder | 2350   | 2369 ± 135   | 43    |
| Sir Aldous      | Masters       | Turtle      | 2650   | 2634 ± 118   | 47    |
| The Baroness    | Masters       | Attacker    | 2750   | 2740 ± 121   | 52    |
| The Kraken      | The deep end  | All-rounder | 3200   | not measured | 1     |

## What to trust

- **Small gaps mean nothing.** Most ranges are about 100 points either way, so treat bots in the same group as equals.
- **The Kraken's 3200 is an estimate.** It is slow to test, and at that level nearly every opponent is too weak to tell us anything.
- **Below 1320 the scale is stretched.** Stockfish's own levels stop there, so the weaker bots are placed by how they score against each other and the bottom level.
- **Chess960 wasn't measured.** Bots use the same rating there, but Maia learned from normal games, so they may be a little weaker.
- **It is not chess.com's scale.** Every site has its own pool of players. Compare your ChessTopia rating with itself over time, not with your chess.com number.

## Do the styles show?

Yes. These come from the same games.

| Style       | Castled | Checks per 30 moves | Quiet moves into the other half | Even piece trades per game |
| ----------- | ------- | ------------------- | ------------------------------- | -------------------------- |
| Attacker    | 67%     | 3.9                 | 20%                             | 1.10                       |
| Turtle      | 81%     | 1.2                 | 7%                              | 1.12                       |
| Trader      | 79%     | 2.0                 | 13%                             | 1.70                       |
| Trickster   | 58%     | 2.9                 | 18%                             | 1.03                       |
| All-rounder | 88%     | 1.9                 | 13%                             | 1.16                       |

Even trades count only captures of the same kind of piece, such as rook for rook.
