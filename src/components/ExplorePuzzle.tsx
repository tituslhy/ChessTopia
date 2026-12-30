import { useMemo, type ReactNode } from "react";
import { botById } from "../lib/bots";
import type { PuzzleLike } from "../lib/results";
import { go } from "../lib/router";
import { newGame } from "../lib/rules";
import { useStore } from "../lib/store";
import { useInsights, useThreat } from "../lib/useInsights";
import { overScore, punishment, reasons } from "../lib/why";
import { Explore } from "./Explore";
import { Icon } from "./ui";

/** The game a saved mistake came from, and which move it was. */
function useSource(id: string) {
  const cut = id.lastIndexOf("-");
  const game = useStore((s) => s.games.find((g) => g.id === id.slice(0, cut)));
  const ply = Number(id.slice(cut + 1));
  return game?.moves[ply] ? { game, ply, played: game.moves[ply] } : null;
}

const after = (fen: string, moves: string[]) => {
  const g = newGame(fen);
  moves.forEach((m) => g.move(m));
  return g.fen();
};

/** A finished puzzle, opened up: why the answer works, and a board to try your own ideas on. */
export function ExplorePuzzle({
  puzzle,
  header,
  onBack,
}: {
  puzzle: PuzzleLike;
  header?: ReactNode;
  onBack: () => void;
}) {
  const source = useSource(puzzle.id);
  const [first, ...answer] = puzzle.moves;
  const root = useMemo(() => after(puzzle.fen, [first]), [puzzle.fen, first]);
  const side = root.split(" ")[1] as "w" | "b";
  const played = source && source.played !== answer[0] ? source.played : null;
  const spots = useMemo(
    () => ({
      best: after(root, answer.slice(0, 1)),
      end: after(root, answer),
      played: played && after(root, [played]),
    }),
    [root, puzzle, played],
  );
  const views = useInsights(
    [...new Set([spots.best, spots.end, ...(spots.played ? [spots.played] : [])])].filter(
      (f) => !newGame(f).isGameOver(),
    ),
    1,
    true,
  );
  const scoreOf = (fen: string) => overScore(fen) ?? views[fen]?.score;
  const score = scoreOf(spots.best);
  const quiet = (fen: string) => (newGame(fen).isCheck() ? null : fen);
  const danger = useThreat(score ? quiet(root) : null, score);

  // Try their threat again after the answer, to see whether it was dealt with.
  const tried = useMemo(() => {
    if (!danger) return undefined;
    try {
      return after(spots.best, [danger]);
    } catch {
      return null;
    }
  }, [danger, spots]);
  const again = useInsights(tried && !newGame(tried).isGameOver() ? [tried] : [], 1, true);
  const dodged = tried
    ? (overScore(tried) ?? again[tried]?.score)
    : tried === null
      ? null
      : undefined;

  const line = [...answer, ...(views[spots.end]?.lines[0].pv ?? [])];
  const reply = spots.played ? views[spots.played]?.lines[0].pv : undefined;
  const playedScore = spots.played ? scoreOf(spots.played) : undefined;
  const names = useMemo(() => {
    const san = (m: string) => newGame(root).move(m).san;
    return { best: san(answer[0]), played: played && san(played) };
  }, [root, puzzle, played]);

  // Worked out when something new is known, not on every step along a line.
  const why = useMemo(
    () =>
      score &&
      reasons({
        before: puzzle.fen,
        last: first,
        fen: root,
        best: answer[0],
        line: line.slice(1),
        score,
        danger,
        dodged,
      }).join(" "),
    [root, score, danger, dodged, line.join()],
  );
  const slip = useMemo(
    () =>
      played &&
      source &&
      score &&
      playedScore &&
      punishment({
        fen: root,
        played,
        reply: reply?.[0],
        best: score,
        score: playedScore,
        answered: source.game.moves[source.ply + 1],
        won: source.game.result === "win",
        bot: botById(source.game.botId).name,
      }).join(" "),
    [root, played, score, playedScore, reply],
  );

  return (
    <Explore
      fen={root}
      lastMove={[first.slice(0, 2), first.slice(2, 4)]}
      flipped={side === "b"}
      header={header}
      back="Back to the puzzle"
      onBack={onBack}
    >
      {(show) => (
        <>
          <div className="prompt" role="status">
            <h1>Why {names.best}?</h1>
            <p>{why ?? "Stockfish is having a look."}</p>
            {slip && <p>{slip}</p>}
          </div>
          <div className="answers">
            <button className="quiet" onClick={() => show(line)}>
              Show {names.best}
            </button>
            {played && (
              <button className="quiet" onClick={() => show([played, ...(reply ?? [])])}>
                Show my {names.played}
              </button>
            )}
          </div>
          {source && (
            <button
              className="quiet"
              onClick={() => go(`review/${source.game.id}/${source.ply + 1}`)}
            >
              See it in the full game <Icon name="next" />
            </button>
          )}
        </>
      )}
    </Explore>
  );
}
