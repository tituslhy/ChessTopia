import { useEffect, useState } from "react";
import { isAbort } from "./engine";
import { engineFor, resetEngine } from "./engines";
import { fileReview } from "./results";
import { finishedReview, reviewGame } from "./review";
import { setState, type GameRecord } from "./store";

interface Job {
  abort: AbortController;
  watchers: Set<(at: Status) => void>;
  at: Status;
}
interface Status {
  progress: number;
  failed: boolean;
}

/** One review per game, however many screens are waiting for it. It stops when nobody is. */
const jobs = new Map<string, Job>();
const FRESH: Status = { progress: 0, failed: false };

function start(game: GameRecord): Job {
  const job: Job = { abort: new AbortController(), watchers: new Set(), at: FRESH };
  jobs.set(game.id, job);
  const tell = (at: Status) => {
    job.at = at;
    job.watchers.forEach((w) => w(at));
  };
  const { signal } = job.abort;
  const run = () =>
    reviewGame(
      (fen, go, multipv) => engineFor("analysis").search(fen, go, { multipv, signal }),
      game,
      (done, total) => tell({ progress: done / total, failed: false }),
    );
  const again = (e: unknown) => {
    if (isAbort(e)) throw e;
    resetEngine("analysis");
    return run();
  };
  run()
    .catch(again)
    .then((review) => setState((s) => fileReview(s, game, review)))
    .catch((e) => {
      if (isAbort(e)) return;
      resetEngine("analysis");
      tell({ ...job.at, failed: true });
    })
    .finally(() => jobs.get(game.id) === job && jobs.delete(game.id));
  return job;
}

/** Have a game reviewed, unless it already is. The result lands in the saved game. */
export function useReviewJob(game: GameRecord | undefined): Status & { retry: () => void } {
  const [at, setAt] = useState(FRESH);
  const [attempt, setAttempt] = useState(0);
  const wanted = game && game.moves.length > 0 && !finishedReview(game) ? game : undefined;
  useEffect(() => {
    if (!wanted) return;
    const job = jobs.get(wanted.id) ?? start(wanted);
    setAt(job.at);
    job.watchers.add(setAt);
    return () => {
      job.watchers.delete(setAt);
      if (job.watchers.size) return;
      job.abort.abort();
      if (jobs.get(wanted.id) === job) jobs.delete(wanted.id);
    };
  }, [wanted?.id, attempt]);
  return { ...at, retry: () => setAttempt((n) => n + 1) };
}
