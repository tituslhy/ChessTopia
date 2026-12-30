# How the bots got their ratings

A bot's rating decides how much you win or lose against it, so a made-up number would make your own rating made up too. These were measured on 29 and 30 December 2026.

## How a bot picks a move

1. **What would a person do?** [Maia-3](https://github.com/CSSLab/maia3), a network trained on human games, looks at the last eight positions and says how likely a player of a given rating is to choose each move.
2. **Taste.** Attackers lean towards checks and pushing forward, turtles towards staying home, traders towards swaps, and so on.
3. **Care.** Bots from 1850 up also ask Stockfish what each likely move loses, and avoid the worst ones. The stronger the bot, the more it listens.
4. **No silly checks.** Attackers and tricksters only lean towards a check or a sacrifice when it holds up. On real positions they now give bad checks about as often as people of their rating, or less.
5. **A roll of the dice.** It picks one of the likely moves, favouring the likeliest, so no two games are the same.

The Kraken skips all this. It is plain Stockfish.

An earlier version used Stockfish with random mistakes, and it played moves no person would. On real Lichess positions, this is how often the bots agreed with the person who was playing. It was measured on 29 December, before the last changes to the attackers and tricksters:

| Bot    | Compared with players rated about | Bot's favourite is the move they played | Sends a piece home early | The players do |
| ------ | --------------------------------- | --------------------------------------- | ------------------------ | -------------- |
| Dex    | 1400                              | 48%                                     | 0.24%                    | 0.40%          |
| Raja   | 1800                              | 52%                                     | 0.07%                    | 0.20%          |
| Otto   | 1800                              | 54%                                     | 0.22%                    | 0.20%          |
| Viktor | 2000                              | 57%                                     | 0.69%                    | 0.20%          |

## Method

1. Bots played each other and eight strength-limited versions of Stockfish, set from 1320 to 2800 with its `UCI_Elo` option.
2. A maximum-likelihood fit put every bot on Stockfish's scale. It covers 1,929 games from 30 December. For the 13 bots whose play didn't change, it also counts their result from 29 December.
3. Each bot has a rating it is meant to have. Where the measurement was too far off, the bot's play was adjusted and it was measured again, without its older games.

Run it again with `npx tsx scripts/calibrate.ts 10 games.jsonl`. Add bot ids, such as `dex,raja`, to measure only those. Do that whenever you change how a bot plays.

## Results

The ± is a 95% range from the fit. The games are those from 30 December.

| Bot             | Level               | Style       | Listed | Measured     | Games |
| --------------- | ------------------- | ----------- | ------ | ------------ | ----- |
| Pip             | Just starting       | Trickster   | 850    | 911 ± 107    | 83    |
| Rocket          | Just starting       | Attacker    | 1000   | 1056 ± 95    | 66    |
| Shelly          | Just starting       | Turtle      | 1050   | 1022 ± 88    | 33    |
| Mabel           | Just starting       | Trader      | 1150   | 1169 ± 83    | 35    |
| Ziggy           | Casual              | Trickster   | 1300   | 1343 ± 103   | 53    |
| Bruno           | Casual              | Turtle      | 1350   | 1313 ± 73    | 50    |
| Blaze           | Casual              | Attacker    | 1350   | 1387 ± 104   | 47    |
| Olive           | Casual              | All-rounder | 1350   | 1378 ± 82    | 15    |
| Uncle Heng      | Casual              | Trader      | 1400   | 1398 ± 76    | 22    |
| Dex             | Improving           | Attacker    | 1500   | 1557 ± 79    | 80    |
| Penny           | Improving           | Trader      | 1500   | 1518 ± 82    | 39    |
| Mortimer        | Improving           | Turtle      | 1550   | 1520 ± 88    | 37    |
| Juno            | Improving           | Trickster   | 1600   | 1633 ± 80    | 82    |
| Saffron         | Club players        | All-rounder | 1700   | 1715 ± 53    | 102   |
| Raja            | Club players        | Attacker    | 1700   | 1696 ± 61    | 130   |
| Greta           | Club players        | Turtle      | 1750   | 1722 ± 61    | 69    |
| Otto            | Club players        | Trader      | 1750   | 1786 ± 67    | 52    |
| Fig             | Club players        | Trickster   | 1750   | 1800 ± 67    | 114   |
| Farah           | Strong club players | Attacker    | 1850   | 1805 ± 75    | 85    |
| Desmond         | Strong club players | Turtle      | 1850   | 1869 ± 76    | 83    |
| Auntie Siew     | Strong club players | Trader      | 1850   | 1841 ± 89    | 63    |
| Theo            | Strong club players | Trickster   | 1850   | 1879 ± 82    | 75    |
| Nix             | Experts             | Trickster   | 1950   | 1955 ± 77    | 89    |
| Nadia           | Experts             | Attacker    | 2000   | 2113 ± 59    | 158   |
| Viktor          | Experts             | Trader      | 2000   | 2009 ± 69    | 51    |
| Ingrid          | Experts             | Turtle      | 2000   | 2092 ± 54    | 126   |
| Marcus          | Nearly masters      | Attacker    | 2200   | 2247 ± 46    | 236   |
| Rosa            | Nearly masters      | Turtle      | 2200   | 2262 ± 56    | 154   |
| Idris           | Nearly masters      | Trader      | 2200   | 2222 ± 64    | 118   |
| Bea             | Nearly masters      | Trickster   | 2200   | 2253 ± 71    | 101   |
| Professor Quill | Masters             | All-rounder | 2350   | 2336 ± 48    | 215   |
| Carmen          | Masters             | Attacker    | 2450   | 2430 ± 36    | 376   |
| Henrik          | Masters             | Turtle      | 2450   | 2453 ± 63    | 127   |
| Sunita          | Masters             | Trader      | 2450   | 2404 ± 63    | 132   |
| Sir Aldous      | Grandmasters        | Turtle      | 2650   | 2652 ± 89    | 36    |
| The Baroness    | Grandmasters        | Attacker    | 2750   | 2726 ± 119   | 45    |
| The Kraken      | The deep end        | All-rounder | 3200   | not measured | 0     |

## What to trust

- **Small gaps mean nothing.** Most ranges are 50 to 100 points either way, so treat bots in the same group as equals.
- **Nadia and Ingrid may be a little stronger than listed.** Both measured about 100 points above 2000.
- **The Kraken's 3200 is an estimate.** It is slow to test, and at that level nearly every opponent is too weak to tell us anything.
- **Below 1320 the scale is stretched.** Stockfish's own levels stop there, so the weaker bots are placed by how they score against each other and the bottom level.
- **The clock wasn't part of it.** Bots now take as long over a move in bullet as people do, so a slow one can lose on time. See [bot-speed.md](bot-speed.md).
- **Chess960 wasn't measured.** Bots use the same rating there, but Maia learned from normal games, so they may be a little weaker.
- **It is not chess.com's scale.** Every site has its own pool of players. Compare your ChessTopia rating with itself over time, not with your chess.com number.

## Do the styles show?

Yes. These come from the same games.

| Style       | Castled | Checks per 30 moves | Quiet moves into the other half | Even piece trades per game |
| ----------- | ------- | ------------------- | ------------------------------- | -------------------------- |
| Attacker    | 78%     | 4.4                 | 38%                             | 1.70                       |
| Turtle      | 92%     | 2.3                 | 25%                             | 1.78                       |
| Trader      | 83%     | 2.7                 | 30%                             | 2.21                       |
| Trickster   | 69%     | 3.4                 | 36%                             | 1.34                       |
| All-rounder | 87%     | 2.6                 | 31%                             | 1.85                       |

Even trades count only captures of the same kind of piece, such as rook for rook. Pawns don't count.
