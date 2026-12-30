# How fast the bots move

In bullet and hyperbullet a bot takes about as long over a move as a person of its rating. It used to answer in a fixed share of its clock, so even Mabel, a 1150 grandmother, could never run out of time.

Only the timing depends on this. The moves are chosen exactly as before, so the ratings in [bot-ratings.md](bot-ratings.md) still stand. Those were measured without a clock, though. In games without an increment, a slow bot can now be beaten on time, just like a slow person.

## What it's based on

2,417 games from eight public Lichess tournaments on 30 December 2026, at 15 seconds, 30 seconds, 1+0, 1+1 and 3+0. Only ratings, moves and clock times were kept. For about 11,500 of the moves, Maia also said how obvious the move was and how likely the one before it had been.

| What was measured                        | What people do                                 |
| ---------------------------------------- | ---------------------------------------------- |
| Typical move at 1+0, rated 1000 to 1200  | 1.7 seconds, and 1 in 10 takes 4.2 or longer   |
| Typical move at 1+0, rated 2200 to 2500  | 1.0 second, and 1 in 10 takes 2.6 or longer    |
| Opening moves                            | Less than half the usual time                  |
| Taking straight back                     | About half the usual time                      |
| After a move hardly anyone would play    | About a quarter longer than after a likely one |
| With less than a tenth of the clock left | About half the usual time                      |

## The rules

`hurriedMs` in `src/lib/time.ts` starts from the usual time for the rating and the time control, and adjusts it for each of the things above. Then:

- **Every move varies**, with a long think now and then. Weaker players vary more.
- **Every game has its own tempo**, because people have quick days and slow days.
- **Some characters have their own pace**, set as `pace` in `src/lib/bots.ts`. Mabel is 25% slower than usual for her rating, and Rocket, a delivery rider, is 20% quicker.
- **Nobody thinks for longer than 8 seconds.**

Blitz and slower games keep their old timing.

## How it compares

How many had run out of time by move 40, for bots in 1,500 simulated games each and for people in the games above:

| Time control | Mabel (1150) | People, 1000 to 1400 | Raja (1700) | People, 1600 to 1800 | Marcus (2200) | People, 2200 to 2500 |
| ------------ | ------------ | -------------------- | ----------- | -------------------- | ------------- | -------------------- |
| 30 seconds   | 85%          | 62%, from 13 players | 28%         | 57%                  | 5%            | 15%                  |
| 1+0          | 76%          | 80%                  | 19%         | 47%                  | 1%            | 10%                  |

So the stronger bots are still a little steadier than people. At 30+1 and 1+1, bots rarely run out of time. In a long 2+1 game, Mabel still can.
