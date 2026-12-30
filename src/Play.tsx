import { useEffect, useMemo, useState, useRef, useEffectEvent } from 'react'
import type { Chess, Color } from 'chess.js'
import {
  Pause,
  Play as PlayIcon,
  Flag,
  Undo2,
  Lightbulb,
  Timer,
  ArrowDownUp,
  Infinity as Infinite,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Swords,
  FolderClock,
  Plus,
} from 'lucide-react'
import {
  bots,
  clock,
  control,
  format,
  initial,
  position,
  signed,
  sound,
  useStored,
  type Settings,
  type Prefs,
  type RecordBook,
  type Log,
  type Result,
} from './core'
import { Board, Avatar, Modal, IconButton, useMoveKeys } from './ui'
import { Setup, Rival } from './Setup'
import { chooseMove, humanMove } from './engine'
import { replyDelay } from './pace'
import { useReview, Coach, symbols } from './Review'
import Piece from './Piece'

type Game = {
  fallback?: boolean
  side: Color
  moves: string[]
  clocks: Record<Color, number>[]
  left: Record<Color, number>
  result?: { score: number; reason: string; change: number }
}
export type PageProps = { prefs: Prefs; book: RecordBook; log: Log }
type PausedGame = { game: Game; settings: Settings; when: number }

function Player({
  name,
  id,
  rating,
  time,
  active,
  bot,
  captures,
  prefs,
}: {
  name: string
  id: number
  rating: number
  time?: number
  active: boolean
  bot: boolean
  captures: string[]
  prefs: Prefs
}) {
  return (
    <div className="player row">
      <Avatar id={id} />
      <div className="playerName">
        <div className="row">
          <b>{name}</b>
          <span>{rating}</span>
          {bot && <small>BOT</small>}
        </div>
        {captures.length > 0 && (
          <div className="captures">
            {captures.sort().map((p, i) => (
              <Piece key={i} type={p[1] as 'p'} color={p[0] as Color} set={prefs.set} />
            ))}
          </div>
        )}
      </div>
      <div
        className={
          'clock row' + (active ? ' ticking' : '') + (time !== undefined && time < 15000 ? ' low' : '')
        }
      >
        {time === undefined ? (
          <Infinite />
        ) : (
          <>
            <Timer size={20} />
            {clock(time)}
          </>
        )}
      </div>
    </div>
  )
}

export function MoveList({
  moves,
  at,
  jump,
  grades,
}: {
  moves: string[]
  at: number
  jump: (i: number) => void
  grades?: Map<number, number>
}) {
  const box = useRef<HTMLDivElement>(null)
  const san = useMemo(() => position(moves).history(), [moves])
  useEffect(() => {
    const el = box.current
    if (el) el.scrollTop = Math.max(0, Math.floor((at - 1) / 2) * 36 - el.clientHeight + 44)
  }, [at])
  return (
    <>
      <div className="moves" ref={box}>
        {!moves.length && <p>Moves will appear here.</p>}
        {san.map(
          (m, i) =>
            i % 2 === 0 && (
              <div key={i}>
                <span>{i / 2 + 1}.</span>
                {[m, san[i + 1]].map(
                  (item, k) =>
                    item && (
                      <button
                        key={k}
                        className={at === i + k + 1 ? 'here' : ''}
                        onClick={() => jump(i + k + 1)}
                      >
                        {item}
                        {!!grades?.get(i + k + 1) && (
                          <b className={'grade' + grades.get(i + k + 1)}>
                            {symbols[grades.get(i + k + 1)!]}
                          </b>
                        )}
                      </button>
                    ),
                )}
              </div>
            ),
        )}
      </div>
      <div className="row between controls">
        <IconButton label="Starting position" disabled={!at} onClick={() => jump(0)}>
          <ChevronsLeft />
        </IconButton>
        <IconButton label="Previous move" disabled={!at} onClick={() => jump(at - 1)}>
          <ChevronLeft />
        </IconButton>
        <span>
          {at} / {moves.length}
        </span>
        <IconButton label="Next move" disabled={at === moves.length} onClick={() => jump(at + 1)}>
          <ChevronRight />
        </IconButton>
        <IconButton
          label="Final position"
          disabled={at === moves.length}
          onClick={() => jump(moves.length)}
        >
          <ChevronsRight />
        </IconButton>
      </div>
    </>
  )
}

export function Play({
  prefs,
  book,
  log,
  review,
  exit,
}: { review?: Result; exit: () => void } & PageProps) {
  const [settings, configure] = useStored('config', initial)
  const [saved, save] = useStored<Game | null>('game', null)
  const [shelf, storeGames] = useStored<PausedGame[]>('pausedGames', [])
  const [showSaved, openSaved] = useState(false)
  const config: Settings = review
    ? {
        ...initial,
        bot: review.bot!,
        rating: review.opponent,
        side: review.side!,
        time: review.time!,
        rated: review.rated,
      }
    : saved?.fallback
      ? { ...settings, rated: false }
      : settings
  const game: Game | null = review
    ? {
        moves: review.moves!,
        side: review.side!,
        left: { w: 0, b: 0 },
        clocks: [],
        result: { score: review.score, reason: review.reason!, change: review.change },
      }
    : saved
  const [paused, pause] = useState(!!game && !game.result)
  const [flip, rotate] = useState(false)
  const [confirm, ask] = useState(false)
  const [modelError, reportError] = useState(false)
  const [index, setIndex] = useState<number | undefined>(
    review ? (review.side === 'w' ? 0 : 1) : undefined,
  )
  const [reviewing, showReview] = useState(!!review)
  const [tip, hint] = useState('')
  const hintRequest = useRef<AbortController | null>(null)
  const [premove, queue] = useState('')
  const bot = bots[config.bot],
    pool = format(config.time)
  const rating = book.ratings[pool]
  const result = game?.result
  const active = !!game && !result && !paused
  const side = game?.side ?? (config.side === 'b' ? 'b' : 'w')
  const last = game?.moves.length ?? 0
  const at = Math.min(index ?? last, last)
  const browsing = at < last
  // The live position drives clocks, bot searches and adjudication even during replay.
  const chess = useMemo(() => position(game?.moves ?? []), [game?.moves])
  const displayed = useMemo(
    () => (browsing ? position(game!.moves.slice(0, at)) : chess),
    [at, browsing, chess, game?.moves],
  )
  function jump(ply: number) {
    queue('')
    setIndex(ply >= last ? undefined : Math.max(0, ply))
  }
  useMoveKeys(!!game, at, last, jump)
  const turn = chess.turn(),
    timed = !!config.time[0]
  const anchor = useRef(performance.now())
  const ended = useRef(false)
  const fen = chess.fen()
  const history = useMemo(() => chess.history({ verbose: true }), [chess])
  const visibleHistory = history.slice(0, at)
  const canReview = !!result && history.some((m) => m.color === side)
  const loss =
    canReview && result.score === 0
      ? (review ??
        book.history.find(
          (g) =>
            g.score === 0 &&
            g.bot === config.bot &&
            g.side === side &&
            g.opponent === config.rating &&
            g.moves?.length === last &&
            g.moves.every((m, i) => m === game!.moves[i]),
        ))
      : undefined
  const analyzing = canReview && reviewing
  const analysis = useReview(history, side, analyzing, analyzing && chess.isDraw())
  const recommendation = analyzing
    ? analysis.notes.find((n) => n.ply === at + 1)?.best.move.lan
    : undefined
  const grades = analyzing ? new Map(analysis.notes.map((n) => [n.ply, n.grade])) : undefined
  function newGame() {
    if (review) return exit()
    if (game && !result && game.moves.length) {
      const left = elapsed()
      if (timed && !left[turn]) return flag({ ...game, left })
      storeGames((old) => [{ game: { ...game, left }, settings, when: Date.now() }, ...old])
    }
    save(null)
    queue('')
    rotate(false)
    showReview(false)
    setIndex(undefined)
    pause(false)
    hint('')
    window.scrollTo(0, 0)
  }
  function resume(item: PausedGame) {
    configure(item.settings)
    save(item.game)
    storeGames((old) => old.filter((g) => g !== item))
    openSaved(false)
    ended.current = false
    anchor.current = performance.now()
    pause(false)
    window.scrollTo(0, 0)
  }
  function start() {
    const ms = config.time[0] * 60000
    save({
      side: config.side === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : config.side,
      moves: [],
      clocks: [],
      left: { w: ms, b: ms },
    })
    ended.current = false
    showReview(false)
    queue('')
    anchor.current = performance.now()
    setIndex(undefined)
    pause(false)
    rotate(false)
    hint('')
    window.scrollTo(0, 0)
  }
  function finish(g: Game, score: number, reason: string) {
    if (ended.current) return
    ended.current = true
    setIndex(undefined)
    ask(false)
    const change = log({
      pool,
      bot: config.bot,
      score,
      rated: config.rated,
      opponent: config.rating,
      moves: g.moves,
      side,
      time: config.time,
      reason,
    })
    save({ ...g, result: { score, reason, change } })
    sound(prefs.sound, score === 1 ? 'win' : 'miss')
  }
  function elapsed() {
    const now = performance.now()
    const left = { ...game!.left }
    if (timed && active) left[turn] = Math.max(0, left[turn] - (now - anchor.current))
    anchor.current = now
    return left
  }
  function flag(g: Game) {
    const material = chess
      .board()
      .flat()
      .filter((p) => p && p.color !== turn && p.type !== 'k')
    if (!material.length) finish(g, 0.5, 'Timeout against a lone king')
    else finish(g, turn === side ? 0 : 1, 'Time expired')
  }
  function play(m: string) {
    if (!active || !game || ended.current) return
    if (turn === side) queue('')
    const left = elapsed()
    if (timed && !left[turn]) return flag({ ...game, left })
    const before = { ...left }
    const next = position(game.moves)
    const played = next.move(m)
    left[turn] += config.time[1] * 1000
    const updated = { ...game, left, moves: [...game.moves, m], clocks: [...game.clocks, before] }
    hint('')
    if (next.isCheckmate()) finish(updated, turn === side ? 1 : 0, 'Checkmate')
    else if (next.isDraw())
      finish(
        updated,
        0.5,
        next.isStalemate()
          ? 'Stalemate'
          : next.isThreefoldRepetition()
            ? 'Threefold repetition'
            : next.isInsufficientMaterial()
              ? 'Insufficient material'
              : 'Fifty-move rule',
      )
    else {
      save(updated)
      sound(prefs.sound, next.isCheck() ? 'check' : played.captured ? 'capture' : 'move')
    }
  }
  const onReply = useEffectEvent((expected: Chess, move: string) => {
    if (chess === expected && active && turn !== side) play(move)
  })
  const clockAtStart = useEffectEvent(() => game!.left[turn])
  const playQueued = useEffectEvent((expected: Chess, move: string) => {
    if (chess === expected && active && turn === side && premove === move) play(move)
  })
  const tick = useEffectEvent(() => {
    if (!game || !active || ended.current) return
    const left = elapsed()
    if (timed && !left[turn]) flag({ ...game, left })
    // A clock tick can be batched with a completed move. Never restore the
    // old position over the new turn, even if both updates run together.
    else
      save((current) =>
        current?.moves === game.moves && !current.result ? { ...current, left } : current,
      )
  })
  useEffect(() => {
    if (!active) return
    const hidden = () => {
      if (document.hidden) {
        tick()
        pause(true)
      }
    }
    document.addEventListener('visibilitychange', hidden)
    const id = timed ? setInterval(tick, 300) : undefined
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [active, timed])
  useEffect(() => {
    if (!active || turn === side) return
    const controller = new AbortController()
    const { signal } = controller
    const started = performance.now()
    const remaining = clockAtStart()
    let timer: ReturnType<typeof setTimeout>
    async function respond() {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const move = game?.fallback
            ? await chooseMove(fen, config.rating, bot.style, pool === 'Bullet' ? 250 : 680, signal)
            : await humanMove(chess, config.rating, bot.style, pool, signal, remaining)
          if (signal.aborted) return
          if (!move) throw new Error('Empty bot reply')
          const delay = replyDelay(chess, history.at(-1), move, config.time, remaining)
          timer = setTimeout(
            () => {
              if (!signal.aborted) onReply(chess, move)
            },
            Math.max(0, delay - (performance.now() - started)),
          )
          return
        } catch (error) {
          if (signal.aborted) return
          // A suspended worker can stop responding. humanMove discards it on
          // timeout, so the next attempt starts a fresh worker for this turn.
          if (attempt === 0) continue
          console.error('Unable to load the human opponent', error)
          pause(true)
          reportError(true)
        }
      }
    }
    void respond()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [
    active,
    chess,
    history,
    turn,
    side,
    fen,
    game?.fallback,
    pool,
    config.rating,
    config.time,
    bot.style,
  ])
  useEffect(() => {
    if (!premove) return
    if (!active) return queue('')
    if (turn !== side) return
    if (!chess.moves({ verbose: true }).some((m) => m.lan === premove)) return queue('')
    const id = setTimeout(() => playQueued(chess, premove), 100)
    return () => clearTimeout(id)
  }, [active, chess, turn, side, premove])
  useEffect(() => {
    hint('')
    return () => hintRequest.current?.abort()
  }, [at, paused, analyzing, result?.reason])
  function undo() {
    if (!game) return
    const i = game.moves.length - (turn === side ? 2 : 1)
    if (i < 0) return
    queue('')
    anchor.current = performance.now()
    save({
      ...game,
      moves: game.moves.slice(0, i),
      clocks: game.clocks.slice(0, i),
      left: game.clocks[i],
    })
  }
  async function suggest() {
    hintRequest.current?.abort()
    const controller = new AbortController()
    hintRequest.current = controller
    hint('…')
    const move = await chooseMove(displayed.fen(), 3000, 'Balanced', 950, controller.signal)
    if (move) hint(move)
  }
  function player(isBot: boolean) {
    const color = isBot ? (side === 'w' ? 'b' : 'w') : side
    return (
      <Player
        name={isBot ? bot.name : prefs.name}
        id={isBot ? config.bot : prefs.avatar}
        rating={isBot ? config.rating : (review?.before ?? rating)}
        bot={isBot}
        prefs={prefs}
        active={active && turn === color}
        time={timed && !review ? (game?.left[color] ?? config.time[0] * 60000) : undefined}
        captures={visibleHistory
          .filter((m) => m.color === color && m.captured)
          .map((m) => (color === 'w' ? 'b' : 'w') + m.captured)}
      />
    )
  }
  const playing = active && !browsing && turn === side
  return (
    <main className="layout">
      <div className="stage">
        {player(!flip)}
        <Board
          chess={displayed}
          prefs={prefs}
          orientation={flip ? (side === 'w' ? 'b' : 'w') : side}
          move={playing ? play : undefined}
          premoveSide={active && !browsing && turn !== side ? side : undefined}
          premove={premove}
          recommendation={recommendation}
          queue={queue}
          tip={tip}
          overlay={
            paused && !browsing && !result && game ? (
              <button
                className="primary"
                onClick={() => {
                  anchor.current = performance.now()
                  pause(false)
                }}
              >
                <PlayIcon />
                Resume game
              </button>
            ) : undefined
          }
        />
        {player(flip)}
      </div>
      {!game ? (
        <Setup config={config} set={configure} rating={rating} start={start}>
          {shelf.length > 0 && (
            <button className="push savedGames" onClick={() => openSaved(true)}>
              <FolderClock size={17} /> Saved ({shelf.length})
            </button>
          )}
          {showSaved && (
            <Modal title="Saved games" close={() => openSaved(false)}>
              <p>Choose a game to resume. Its clock starts when you return to the board.</p>
              {shelf.map((item) => {
                const { game, settings, when } = item
                const color = game.side === 'w' ? 'White' : 'Black'
                return (
                  <button className="row savedMatch" key={when} onClick={() => resume(item)}>
                    <Avatar id={settings.bot} />
                    <span>
                      {bots[settings.bot].name} · {settings.rating} · {control(settings.time)}
                      <small>
                        {color} · Move {Math.floor(game.moves.length / 2) + 1} ·{' '}
                        {settings.rated && !game.fallback ? 'Rated' : 'Practice'}
                      </small>
                      <small>
                        Last move · {game.moves.at(-1)} · {new Date(when).toLocaleString()}
                      </small>
                    </span>
                    <PlayIcon className="push" size={18} />
                  </button>
                )
              })}
            </Modal>
          )}
        </Setup>
      ) : (
        <aside className={'panel match' + (analyzing ? ' analyzing' : '')}>
          <div className="row between">
            <h2>{analyzing ? 'Game review' : pool + ' · ' + control(config.time)}</h2>
            <div className="row">
              {!result && (
                <button className="newMatch" title="Save this game and start another" onClick={newGame}>
                  <Plus size={16} />
                  New game
                </button>
              )}
              <IconButton label="Flip board" onClick={() => rotate(!flip)}>
                <ArrowDownUp />
              </IconButton>
              {!result && (
                <IconButton
                  label={paused ? 'Resume' : 'Pause'}
                  onClick={() => {
                    if (paused) {
                      jump(last)
                      anchor.current = performance.now()
                    } else tick()
                    pause(!paused)
                  }}
                >
                  {paused ? <PlayIcon /> : <Pause />}
                </IconButton>
              )}
            </div>
          </div>
          {!analyzing && <Rival config={config} />}
          <div className="row between status" aria-live="polite">
            {result ? (
              <div>
                <h2>
                  {result.score === 1 ? 'You won!' : result.score === 0 ? bot.name + ' won' : 'Draw'}
                </h2>
                <small>
                  {result.reason} · {config.rated ? pool + ' ' + signed(result.change) : 'Practice'}
                </small>
              </div>
            ) : browsing ? (
              <>
                <small>{paused ? 'Paused' : timed ? 'Clock running' : 'Reviewing moves'}</small>
                <button className="backLive" onClick={() => jump(last)}>
                  Back to game
                </button>
              </>
            ) : (
              <>
                {premove ? (
                  <button className="cancelPremove" onClick={() => queue('')}>
                    Cancel premove · {premove}
                  </button>
                ) : (
                  <b>
                    {paused
                      ? 'Paused'
                      : playing
                        ? chess.isCheck()
                          ? 'You’re in check'
                          : 'Your move'
                        : bot.name + ' is thinking…'}
                  </b>
                )}
                <small>
                  {active && !playing && !premove
                    ? 'Premove now'
                    : game.fallback
                      ? 'Stockfish practice'
                      : config.rated
                        ? 'Rated'
                        : 'Practice'}
                </small>
              </>
            )}
          </div>
          {loss && (
            <a className="row lossLink" href={'#puzzles/losses/' + loss.when}>
              Practice mistakes <ChevronRight size={17} className="push" />
            </a>
          )}
          {analyzing && <Coach analysis={analysis} at={at} jump={jump} />}
          {canReview && !analyzing && (
            <button
              className="primary reviewButton"
              onClick={() => {
                hintRequest.current?.abort()
                hint('')
                showReview(true)
                jump(side === 'w' ? 0 : 1)
              }}
            >
              Game review
            </button>
          )}
          <MoveList moves={game.moves} at={at} jump={jump} grades={grades} />
          {(result || config.hints) && !analyzing && tip && (
            <small>
              {tip === '…' ? 'Analyzing…' : 'Suggested move · ' + tip.slice(0, 2) + ' → ' + tip.slice(2)}
            </small>
          )}
          <div className="actions row">
            {config.takebacks && !result && (
              <button
                disabled={!active || browsing || game.moves.length < (side === 'w' ? 1 : 2)}
                onClick={undo}
              >
                <Undo2 />
                Undo
              </button>
            )}
            {analyzing && <button onClick={() => showReview(false)}>Close review</button>}
            {!analyzing && (result || config.hints) && (
              <button
                disabled={(!result && !playing) || displayed.isGameOver() || tip === '…'}
                onClick={suggest}
              >
                <Lightbulb />
                {result ? 'Best move' : 'Hint'}
              </button>
            )}
            {!result && (
              <button onClick={() => ask(true)}>
                <Flag />
                Resign
              </button>
            )}
            {result && (
              <button className="primary" onClick={newGame}>
                {review ? 'Back' : 'New game'}
              </button>
            )}
          </div>
          {result && !review && !analyzing && (
            <button className="primary" onClick={start}>
              <Swords />
              Rematch
            </button>
          )}
          {modelError && !result && (
            <Modal title="Game paused" close={() => reportError(false)}>
              <p>
                Couldn’t load {bot.name}’s human playing style. Retry, or finish with Stockfish for
                practice. Switching to practice keeps your rating unchanged.
              </p>
              <button
                className="primary"
                onClick={() => {
                  reportError(false)
                  anchor.current = performance.now()
                  pause(false)
                }}
              >
                Retry
              </button>
              <button
                onClick={() => {
                  save({ ...game, fallback: true })
                  reportError(false)
                  anchor.current = performance.now()
                  pause(false)
                }}
              >
                Continue unrated
              </button>
            </Modal>
          )}
          {confirm && !result && (
            <Modal title="Resign game?" close={() => ask(false)}>
              <p>
                {config.rated
                  ? 'Resigning counts as a rated loss.'
                  : 'This will end your practice game.'}
              </p>
              <button className="primary" onClick={() => finish(game, 0, 'Resignation')}>
                Resign game
              </button>
              <button onClick={() => ask(false)}>Keep playing</button>
            </Modal>
          )}
        </aside>
      )}
    </main>
  )
}
