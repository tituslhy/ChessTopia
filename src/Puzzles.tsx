import { useState, useEffect, useMemo } from 'react'
import {
  Puzzle,
  Lightbulb,
  ArrowRight,
  RotateCcw,
  Eye,
  ChevronLeft,
  ChevronRight,
  Target,
  ListFilter,
} from 'lucide-react'
import { useStored, position, signed, sound } from './core'
import { Board, RatingInfo, Avatar, IconButton, Modal } from './ui'
import type { PageProps } from './Play'

type PuzzleRow = [string, string, string, number, string]
type Attempt = {
  row: PuzzleRow
  ply: number
  outcome?: 'miss' | 'solved' | 'shown' | 'retry'
  change?: number
  practice: boolean
}
const themes = [
  'All',
  'mateIn1',
  'mateIn2',
  'mateIn3',
  'fork',
  'pin',
  'skewer',
  'discoveredAttack',
  'hangingPiece',
  'defensiveMove',
  'endgame',
  'promotion',
]
const title = (s: string) =>
  s.charAt(0).toUpperCase() +
  s
    .slice(1)
    .replace(/([A-Z0-9])/g, ' $1')
    .toLowerCase()
let library: PuzzleRow[] = []
export function Puzzles({ prefs, book, log }: PageProps) {
  const [data, setData] = useState(library)
  const [error, fail] = useState(false)
  const [current, set] = useStored<Attempt | null>('puzzle', null)
  const [mode, saveMode] = useStored('theme', 'All')
  const [difficultyOffset, saveLevel] = useStored('level', 0)
  const [theme, filter] = useState(mode)
  const [level, adjust] = useState(difficultyOffset)
  const [filters, edit] = useState(false)
  const [bad, wrong] = useState('')
  const [tip, hint] = useState('')
  const [review, seek] = useState<number>()
  const rating = book.ratings.Puzzles
  useEffect(() => {
    if (!library.length)
      fetch('/puzzles.json')
        .then((res) => res.json())
        .then((rows) => {
          library = rows
          setData(rows)
        })
        .catch(() => fail(true))
  }, [])
  function next(group = mode, diff = difficultyOffset) {
    if (!data.length) return
    const missed = new Set(book.missed)
    const seen = new Set(book.seen)
    const pool = data.filter((row) =>
      group === 'Missed' ? missed.has(row[0]) : group === 'All' || row[4].split(' ').includes(group),
    )
    const fresh = pool.filter((row) => !seen.has(row[0]))
    const candidates = fresh.length ? fresh : pool
    const other = candidates.filter((row) => row[0] !== current?.row[0])
    const list = other.length ? other : candidates
    if (!list.length) {
      saveMode('All')
      next('All', diff)
      return
    }
    let best = Infinity,
      row = list[0]
    for (const item of list) {
      const distance = Math.abs(item[3] - rating - diff)
      const weight = Math.random() * (group === 'Missed' ? 1 : Math.exp(Math.min(25, distance / 145)))
      if (weight < best) {
        row = item
        best = weight
      }
    }
    set({ row, ply: 1, practice: seen.has(row[0]) })
    wrong('')
    hint('')
    seek(undefined)
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    if (data.length && !current) next()
  }, [data])
  const line = useMemo(() => current?.row[2].split(' ') ?? [], [current?.row])
  const ply = review ?? current?.ply ?? 1
  const chess = useMemo(() => position(line.slice(0, ply), current?.row[1]), [line, ply, current?.row])
  const ended = ['solved', 'shown', 'retry'].includes(current?.outcome ?? '')
  const auto = !!current && !ended && current.ply % 2 === 0
  useEffect(() => {
    if (!current || !auto) return
    const id = setTimeout(() => {
      set({ ...current, ply: current.ply + 1 })
      sound(prefs.sound)
    }, 420)
    return () => clearTimeout(id)
  }, [current, auto])
  if (!current)
    return (
      <main className="empty">
        {error ? (
          <button onClick={() => location.reload()}>Reload puzzle library</button>
        ) : (
          'Preparing puzzles…'
        )}
      </main>
    )
  const a = current
  const [id, fen, , difficulty, tags] = a.row
  const side = fen.split(' ')[1] === 'w' ? 'b' : 'w'
  const sideText = side === 'w' ? 'White' : 'Black'
  const result = (score: number) =>
    log({ score, pool: 'Puzzles', opponent: difficulty, puzzle: id, rated: !a.practice })
  const failed = () => a.change ?? result(0)
  function play(m: string) {
    const played = position(line.slice(0, a.ply), fen)
    played.move(m)
    hint('')
    if (line[a.ply] !== m && !played.isCheckmate()) {
      sound(prefs.sound, 'miss')
      wrong(m.slice(2, 4))
      set({ ...a, change: failed(), outcome: 'miss' })
      return
    }
    wrong('')
    if (a.ply === line.length - 1 || played.isCheckmate()) {
      sound(prefs.sound, 'win')
      const solution = [...line.slice(0, a.ply), m]
      const row: PuzzleRow = [id, fen, solution.join(' '), difficulty, tags]
      set({
        ...a,
        row,
        ply: solution.length,
        change: a.change ?? result(1),
        outcome: a.outcome === 'miss' ? 'retry' : 'solved',
      })
    } else {
      sound(prefs.sound)
      set({ ...a, ply: a.ply + 1 })
    }
  }
  function assist(reveal: boolean) {
    wrong('')
    const change = failed()
    if (reveal) {
      hint('')
      set({ ...a, outcome: 'shown', change, ply: line.length })
      seek(1)
    } else {
      hint(tip ? line[a.ply] : line[a.ply].slice(0, 2))
      set({ ...a, outcome: 'miss', change })
    }
  }
  const solution = ended ? position(line, fen).history() : []
  const status =
    a.outcome === 'shown'
      ? 'Solution'
      : ended
        ? a.outcome === 'retry'
          ? 'Solved on retry'
          : 'Puzzle solved!'
        : bad
          ? 'Try another move'
          : tip
            ? 'Follow the highlight'
            : auto
              ? 'Good move!'
              : a.ply > 1
                ? 'Keep going'
                : sideText + ' to move'
  return (
    <main className="layout">
      <div className="stage">
        <div className="player row">
          <Target />
          <b>{ended ? 'Solution' : auto ? 'Opponent’s reply' : sideText + ' to move'}</b>
          <span className="push muted">Puzzle #{id}</span>
        </div>
        <Board
          chess={chess}
          orientation={side}
          prefs={prefs}
          move={!ended && !auto ? play : undefined}
          tip={tip}
          bad={bad}
        />
        <div className="player row">
          <Avatar id={prefs.avatar} />
          <b>{prefs.name}</b>
          <span className="muted">{rating}</span>
          <span className="push">
            {a.practice ? 'Practice' : a.change !== undefined ? signed(a.change) : 'Rated puzzle'}
          </span>
        </div>
      </div>
      <aside className="panel training">
        <div className="row between">
          <div className="row heading">
            <Puzzle />
            <h1>Puzzles</h1>
          </div>
          <IconButton
            label="Puzzle settings"
            onClick={() => {
              filter(mode)
              adjust(difficultyOffset)
              edit(true)
            }}
          >
            <ListFilter />
          </IconButton>
        </div>
        <div className="trainingHero">
          <small>Your puzzle rating</small>
          <div className="row">
            <h1>{rating}</h1>
            <RatingInfo puzzle rating={rating - (a.change ?? 0)} opponent={difficulty} />
          </div>
          <div className="row between">
            <span>Difficulty {difficulty}</span>
            <span>{mode === 'All' ? 'Mixed tactics' : title(mode)}</span>
          </div>
        </div>
        <section aria-live="polite">
          <h2>{status}</h2>
          {ended ? (
            <>
              <p>{tags.split(' ').map(title).join(' · ')}</p>
              <div className="solution">
                {solution.map((move, i) => (
                  <button key={i} className={ply === i + 1 ? 'chosen' : ''} onClick={() => seek(i + 1)}>
                    {move}
                  </button>
                ))}
              </div>
              <div className="row between controls">
                <IconButton label="Previous move" disabled={ply === 1} onClick={() => seek(ply - 1)}>
                  <ChevronLeft />
                </IconButton>
                <small>Review solution</small>
                <IconButton
                  label="Next move"
                  disabled={ply === line.length}
                  onClick={() => seek(ply + 1)}
                >
                  <ChevronRight />
                </IconButton>
              </div>
            </>
          ) : (
            <p>
              {a.outcome === 'miss'
                ? 'Keep practicing. Only your first attempt counts toward your rating.'
                : a.practice
                  ? 'You’ve seen this puzzle before. Solve it again for practice.'
                  : 'Find the best sequence. A hint or a wrong move counts as a miss.'}
            </p>
          )}
        </section>
        <div className="bottom">
          {ended ? (
            <>
              <button
                onClick={() => {
                  set({ ...a, ply: 1, outcome: undefined, change: undefined, practice: true })
                  seek(undefined)
                }}
              >
                <RotateCcw />
                Try again
              </button>
              <button className="primary" disabled={!data.length} onClick={() => next()}>
                Next puzzle
                <ArrowRight />
              </button>
            </>
          ) : (
            <>
              <button className="primary" disabled={auto} onClick={() => assist(false)}>
                <Lightbulb />
                {tip ? 'Show move' : 'Get a hint'}
              </button>
              <button disabled={auto} onClick={() => assist(true)}>
                <Eye />
                Show solution
              </button>
            </>
          )}
        </div>
        {filters && (
          <Modal title="Puzzle settings" close={() => edit(false)}>
            <p>Choose the next puzzle. Switching puzzles leaves the current score as it is.</p>
            <h3>Difficulty</h3>
            <div className="times">
              {[-250, 0, 250].map((v, i) => (
                <button key={v} className={level === v ? 'chosen' : ''} onClick={() => adjust(v)}>
                  {['Easier', 'Adaptive', 'Harder'][i]}
                </button>
              ))}
            </div>
            <h3>Focus</h3>
            <div className="filters">
              {[...themes, 'Missed'].map((t) => (
                <button
                  key={t}
                  disabled={t === 'Missed' && !book.missed.length}
                  className={theme === t ? 'chosen' : ''}
                  onClick={() => filter(t)}
                >
                  {title(t)}
                  {t === 'Missed' ? ' (' + book.missed.length + ')' : ''}
                </button>
              ))}
            </div>
            <button
              className="primary"
              disabled={!data.length}
              onClick={() => {
                edit(false)
                saveMode(theme)
                saveLevel(level)
                next(theme, level)
              }}
            >
              Load puzzle
            </button>
          </Modal>
        )}
      </aside>
    </main>
  )
}
