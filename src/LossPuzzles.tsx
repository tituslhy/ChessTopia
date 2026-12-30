import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ChevronRight, Eye, Lightbulb, RotateCcw, Target } from 'lucide-react'
import { Chess } from 'chess.js'
import { bots, control, position, sound, type Prefs, type RecordBook, type Result } from './core'
import { Avatar, Board, useMoveKeys } from './ui'
import { lesson, severity, useReview, type Note } from './Review'
import { reviewPosition } from './engine'

type Loss = Result & Required<Pick<Result, 'bot' | 'moves' | 'side' | 'time'>>

function isLoss(game: Result): game is Loss {
  return (
    game.score === 0 &&
    !game.puzzle &&
    game.bot !== undefined &&
    !!game.time &&
    !!game.side &&
    !!game.moves &&
    game.moves.length >= (game.side === 'w' ? 1 : 2)
  )
}

export function LossPuzzles({
  book,
  prefs,
  gameId,
}: {
  book: RecordBook
  prefs: Prefs
  gameId?: string
}) {
  const losses = book.history.filter(isLoss)
  const game = losses.find((g) => String(g.when) === gameId)
  if (game) return <Practice key={game.when} game={game} prefs={prefs} />
  return (
    <main className="progress lossLibrary">
      <a href="#puzzles" className="row">
        <ArrowLeft size={16} />
        Back to puzzles
      </a>
      <h1>My losses</h1>
      <p>
        {losses.length
          ? 'Choose a game to turn your mistakes into practice puzzles. Your ratings stay unchanged.'
          : 'Lost games where you made a move will appear here. Come back after playing a bot.'}
      </p>
      {losses.length === 0 && (
        <a className="row" href="#play">
          Play a bot <ArrowRight size={16} />
        </a>
      )}
      {losses.map((g) => (
        <a href={'#puzzles/losses/' + g.when} key={g.when} className="row savedMatch">
          <Avatar id={g.bot} />
          <span>
            <b>
              {bots[g.bot].name} · {g.opponent} · {control(g.time)}
            </b>
            <small>
              {g.side === 'w' ? 'White' : 'Black'} · {g.reason} · {new Date(g.when).toLocaleString()}
            </small>
          </span>
          <ChevronRight className="push" size={18} />
        </a>
      ))}
    </main>
  )
}

function Practice({ game, prefs }: { game: Loss; prefs: Prefs }) {
  const history = useMemo(() => position(game.moves).history({ verbose: true }), [game.moves])
  const { notes, total, error, retry } = useReview(history, game.side, true, false)
  const [index, choose] = useState(0)
  const puzzles = notes.filter((n) => n.grade > 0).sort((a, b) => b.grade - a.grade || a.ply - b.ply)
  const ready = notes.length === total
  const note = puzzles[index]
  if (!ready || !note)
    return (
      <main className="progress lossLibrary">
        <a className="row" href="#puzzles/losses">
          <ArrowLeft size={16} />
          My losses
        </a>
        <h1>Against {bots[game.bot].name}</h1>
        {error ? (
          <>
            <p>Stockfish couldn’t finish checking your moves.</p>
            <button className="primary" onClick={retry}>
              Retry analysis
            </button>
          </>
        ) : !ready ? (
          <>
            <p role="status">
              Finding opportunities in your game · {notes.length} / {total} moves
            </p>
            <progress value={notes.length} max={total} aria-label="Moves checked" />
          </>
        ) : (
          <p>Stockfish found no clear mistakes to turn into puzzles in this game. Try another loss.</p>
        )}
      </main>
    )
  function selectPuzzle(next: number) {
    choose(next)
    window.scrollTo(0, 0)
  }
  return (
    <Drill
      key={note.ply}
      game={game}
      prefs={prefs}
      note={note}
      index={index}
      choose={selectPuzzle}
      count={puzzles.length}
    />
  )
}

// One decision per puzzle. Continuations illustrate the idea after the answer.
function continuation(fen: string, moves: string[]) {
  const board = new Chess(fen)
  const line: string[] = []
  for (const lan of moves) {
    const next = board.moves({ verbose: true }).find((m) => m.lan === lan)
    if (!next) break
    board.move(next)
    line.push(lan)
  }
  return line
}

function Drill({
  game,
  prefs,
  note,
  index,
  count,
  choose,
}: {
  game: Loss
  prefs: Prefs
  note: Note
  index: number
  count: number
  choose: (i: number) => void
}) {
  const { played, best } = note
  const fen = played.before
  const [tip, hint] = useState('')
  const [bad, wrong] = useState('')
  const [answer, finish] = useState<string[]>()
  const [shown, reveal] = useState(false)
  const [ply, seek] = useState(0)
  const [checking, check] = useState(false)
  const [error, fail] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  const board = useMemo(() => position(answer?.slice(0, ply) ?? [], fen), [answer, ply, fen])
  useMoveKeys(!!answer, ply, answer?.length ?? 0, seek)
  function solve(line: string[], show = false) {
    wrong('')
    hint('')
    fail(false)
    finish(continuation(fen, line))
    reveal(show)
    seek(show ? 0 : 1)
    if (!show) sound(prefs.sound, 'win')
  }
  async function play(lan: string) {
    if (checking || answer) return
    hint('')
    fail(false)
    wrong('')
    if (lan === best.move.lan) return solve([lan, ...(best.continuation ?? [])])
    const after = position([lan], fen)
    if (after.isCheckmate()) return solve([lan])
    if (lan !== played.lan) {
      // Other strong defenses and tactical solutions can be just as good.
      const controller = new AbortController()
      request.current = controller
      check(true)
      try {
        const reply = after.isDraw() ? undefined : await reviewPosition(after.fen(), controller.signal)
        if (controller.signal.aborted) return
        if (!severity(best.score, reply ? -reply.score : 0)) {
          return solve(reply ? [lan, reply.move.lan, ...(reply.continuation ?? []).slice(0, 2)] : [lan])
        }
      } catch {
        if (!controller.signal.aborted) fail(true)
        return
      } finally {
        if (!controller.signal.aborted) check(false)
      }
    }
    wrong(lan.slice(2, 4))
    sound(prefs.sound, 'miss')
  }
  function restart() {
    finish(undefined)
    reveal(false)
    seek(0)
    hint('')
    wrong('')
    fail(false)
  }
  const color = (side: 'w' | 'b') => (side === 'w' ? 'White' : 'Black')
  const alternative = answer && answer[0] !== best.move.lan
  const status = shown
    ? 'Suggested line'
    : answer
      ? 'Puzzle solved!'
      : checking
        ? 'Checking your move…'
        : error
          ? 'Couldn’t check that move'
          : bad
            ? 'Try another move'
            : 'Find a stronger move'
  return (
    <main className="layout">
      <div className="stage">
        <div className="player row">
          <Target />
          <b>
            {board.isCheckmate()
              ? 'Checkmate'
              : board.isDraw()
                ? 'Draw'
                : color(board.turn()) + ' to move'}
          </b>
          <span className="push muted">Move {Math.ceil(note.ply / 2)}</span>
        </div>
        <Board
          chess={board}
          orientation={game.side}
          prefs={prefs}
          move={answer || checking ? undefined : play}
          tip={tip}
          bad={bad}
          recommendation={answer?.[ply]}
        />
        <div className="player row">
          <Avatar id={prefs.avatar} />
          <b>{prefs.name}</b>
          <span className="push muted">Unrated practice</span>
        </div>
      </div>
      <aside className="panel drill">
        <a className="row" href="#puzzles/losses">
          <ArrowLeft size={16} />
          My losses
        </a>
        <div className="trainingHero">
          <div className="row">
            <Avatar id={game.bot} />
            <h2>
              vs {bots[game.bot].name} · {game.opponent}
            </h2>
          </div>
          <div className="row between">
            <span>
              {game.pool} · {control(game.time)}
            </span>
            <b>
              Puzzle {index + 1} / {count}
            </b>
          </div>
        </div>
        <section aria-live="polite">
          <h2>{status}</h2>
          {!answer ? (
            <p>
              {tip
                ? 'Look at the highlighted piece.'
                : 'You’re back at a decision from your game. Play one move for ' +
                  color(game.side) +
                  '.'}
            </p>
          ) : (
            <>
              <p>
                You played <b>{played.san}</b> in the game. {lesson(note)}
              </p>
              {note.reply && (
                <small>
                  Possible reply to {played.san} · {note.reply.move.san}
                </small>
              )}
              <p>
                {alternative
                  ? 'Your move also works. Stockfish suggested ' + best.move.san + '.'
                  : 'See how the position could continue.'}
              </p>
              <div className="solution">
                <button
                  aria-label="Starting position"
                  className={ply === 0 ? 'chosen' : ''}
                  onClick={() => seek(0)}
                >
                  <RotateCcw size={16} />
                </button>
                {position(answer, fen)
                  .history()
                  .map((san, i) => (
                    <button
                      className={ply === i + 1 ? 'chosen' : ''}
                      key={i}
                      onClick={() => seek(i + 1)}
                    >
                      {san}
                    </button>
                  ))}
              </div>
            </>
          )}
        </section>
        <div className="bottom">
          {answer ? (
            <>
              <button onClick={restart}>
                <RotateCcw />
                Try again
              </button>
              {index + 1 < count ? (
                <button className="primary" onClick={() => choose(index + 1)}>
                  Next puzzle <ArrowRight />
                </button>
              ) : (
                <a className="primary row" href="#puzzles/losses">
                  Choose another game <ArrowRight />
                </a>
              )}
            </>
          ) : (
            <>
              <button
                className="primary"
                disabled={checking}
                onClick={() => {
                  wrong('')
                  hint(tip ? best.move.lan : best.move.from)
                }}
              >
                <Lightbulb />
                {tip ? 'Show move' : 'Get a hint'}
              </button>
              <button
                disabled={checking}
                onClick={() => solve([best.move.lan, ...(best.continuation ?? [])], true)}
              >
                <Eye />
                Show solution
              </button>
            </>
          )}
        </div>
        {count > 1 && (
          <div className="row between drillNav">
            <button disabled={!index} onClick={() => choose(index - 1)}>
              <ArrowLeft size={16} /> Previous
            </button>
            {!answer && (
              <button disabled={index === count - 1} onClick={() => choose(index + 1)}>
                Skip <ArrowRight size={16} />
              </button>
            )}
          </div>
        )}
      </aside>
    </main>
  )
}
