"""Select 24,000 puzzles from a decompressed Lichess puzzle CSV on stdin.

Source: https://database.lichess.org/#puzzles (CC0, December 2026 snapshot)
To refresh from a downloaded archive, run from the project root:
    zstd -dc lichess_db_puzzle.csv.zst | python3 data/select_puzzles.py

The selector stops reading once all 48 groups are full. zstd may report
a closed pipe after the 24,000 puzzles have been selected.
"""

import csv
import json
import sys
from collections import Counter
from pathlib import Path


def select(rows):
    # Balance each 100-point band by the solver's color. The CSV begins
    # one ply earlier, with the opponent to move.
    counts = Counter()
    seen = set()
    for row in rows:
        if not row["Themes"]:
            continue
        rating = int(row["Rating"])
        if not 400 <= rating < 2800:
            continue
        fen = row["FEN"]
        bucket = (rating // 100, fen.split()[1])
        if counts[bucket] >= 500:
            continue
        if (int(row["RatingDeviation"]) > 105 or int(row["Popularity"]) < 83
                or int(row["NbPlays"]) < 20):
            continue
        position = fen.rsplit(" ", 2)[0]
        if position in seen:
            continue
        seen.add(position)
        counts[bucket] += 1
        yield [row["PuzzleId"], fen, row["Moves"], rating, row["Themes"]]
        if len(seen) == 24000:
            return
    raise SystemExit(f"Only {len(seen)} qualifying puzzles. Supply more rows.")


if __name__ == "__main__":
    puzzles = list(select(csv.DictReader(sys.stdin)))
    puzzles.sort(key=lambda entry: entry[3])
    output = Path(__file__).resolve().parents[1] / "public" / "puzzles.json"
    output.parent.mkdir(exist_ok=True)
    with output.open("w", encoding="utf-8") as file:
        file.write("[\n")
        file.write(",\n".join(json.dumps(p, separators=(",", ":")) for p in puzzles))
        file.write("\n]\n")
    print(f"Wrote {len(puzzles):,} puzzles to {output}")
