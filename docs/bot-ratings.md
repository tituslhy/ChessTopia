# How the bots got their ratings

A bot's rating decides how much you win or lose against it, so a made-up number would make your own rating made up too. These were measured on 29 December 2026.

## Method

1. Bots played each other and eight strength-limited versions of Stockfish, set from 1320 to 2800 with its `UCI_Elo` option.
2. A maximum-likelihood fit over all 943 games put every bot on Stockfish's scale.
3. The result was rounded to the nearest 50, nudged where two bots would have tied.

Run it again with `npx tsx scripts/calibrate.ts 10 games.jsonl`. Do that whenever you change how a bot plays.

## Results

The ± is a 95% range from the fit.

| Bot | Style | Listed | Measured | Games |
| --- | --- | --- | --- | --- |
| Pip | Trickster | 200 | 224 ± 136 | 73 |
| Shelly | Turtle | 400 | 405 ± 110 | 76 |
| Rocket | Attacker | 600 | 613 ± 102 | 85 |
| Mabel | Trader | 850 | 828 ± 92 | 93 |
| Bruno | Turtle | 950 | 940 ± 88 | 97 |
| Ziggy | Trickster | 1000 | 984 ± 76 | 129 |
| Olive | All-rounder | 1200 | 1207 ± 70 | 126 |
| Blaze | Attacker | 1250 | 1216 ± 73 | 117 |
| Mortimer | Turtle | 1350 | 1359 ± 71 | 105 |
| Dex | Attacker | 1450 | 1463 ± 76 | 103 |
| Saffron | All-rounder | 1750 | 1729 ± 102 | 67 |
| Viktor | Trader | 2000 | 2015 ± 82 | 88 |
| Nix | Trickster | 2100 | 2122 ± 81 | 87 |
| Nadia | Attacker | 2200 | 2200 ± 89 | 77 |
| Professor Quill | All-rounder | 2550 | 2570 ± 91 | 82 |
| Sir Aldous | Turtle | 2750 | 2736 ± 84 | 86 |
| The Baroness | Attacker | 2850 | 2844 ± 94 | 77 |
| The Kraken | All-rounder | 3200 | not measured | 1 |

## What to trust

- **The Kraken's 3200 is an estimate.** It is slow to test, and at that level nearly every opponent is too weak to tell us anything.
- **Below 1320 the scale is stretched.** Stockfish's own levels stop there, so the weaker bots are placed by how they score against each other and the bottom level.
- **It is not chess.com's scale.** Every site has its own pool of players. Compare your ChessTopia rating with itself over time, not with your chess.com number.

## Do the styles show?

Yes. These are averages over each side's first 30 moves in the same games.

| Style | Castled | Checks | Quiet moves into your half | Even piece trades |
| --- | --- | --- | --- | --- |
| Attacker | 24% | 2.5 | 17% | 0.74 |
| Turtle | 42% | 0.8 | 7% | 0.55 |
| Trader | 35% | 1.5 | 11% | 1.02 |
| Trickster | 17% | 1.8 | 14% | 0.48 |
| All-rounder | 42% | 1.1 | 11% | 0.70 |

Checks are per 30 moves. Even trades count only captures of the same kind of piece, such as rook for rook.
