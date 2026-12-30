import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Swords,
  Puzzle,
  ChartNoAxesCombined,
  Palette,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronRight,
  Clock,
  Timer,
  Zap,
  Infinity as Infinite,
  Rabbit,
} from 'lucide-react'
import {
  type Result,
  type Log,
  type Prefs,
  type Format,
  emptyBook,
  defaults,
  useStored,
  bots,
  control,
  delta,
  puzzleGain,
  clock,
  formats,
  signed,
  unlock,
} from './core'
import { Play } from './Play'
import { Puzzles } from './Puzzles'
import { LossPuzzles } from './LossPuzzles'
import { Avatar, Profile, IconButton } from './ui'
import './style.css'

const navItems = [
  ['play', Swords],
  ['puzzles', Puzzle],
  ['progress', ChartNoAxesCombined],
] as const

function App() {
  const [prefs, save] = useStored('preferences', defaults)
  const [book, update] = useStored('book', emptyBook)
  const [page, go] = useState(location.hash.slice(1) || 'play')
  const [section, mode, gameId] = page.split('/')
  const [review, view] = useState<Result>()
  const [modal, show] = useState('')
  const [pool, focus] = useState<Format>(book.history[0]?.pool ?? 'Rapid')
  const [warning, warn] = useState(false)
  const [offline, setOffline] = useState('Preparing offline play…')
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
      setOffline('Online only')
      return
    }
    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        const worker = registration.installing
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'redundant' && !registration.active)
            setOffline('Unable to save for offline play. Reload to retry.')
        })
        return navigator.serviceWorker.ready
      })
      .then(() => setOffline('Ready for offline play'))
      .catch(() => setOffline('Offline play unavailable'))
  }, [])
  useEffect(() => {
    const navigate = () => {
      go(location.hash.slice(1) || 'play')
      view(undefined)
      window.scrollTo(0, 0)
    }
    const storage = () => warn(true)
    window.addEventListener('hashchange', navigate)
    window.addEventListener('storage-failed', storage)
    return () => {
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('storage-failed', storage)
    }
  }, [])
  const patch = (data: Partial<Prefs>) => save({ ...prefs, ...data })
  const log: Log = (data) => {
    focus(data.pool)
    const before = book.ratings[data.pool]
    const base = data.rated ? delta(before, data.opponent, data.score) : 0
    const change =
      data.rated && data.pool === 'Puzzles' && data.score === 1 && data.puzzleTime
        ? puzzleGain(base, data.puzzleTime)
        : base
    update((old) => {
      const id = data.puzzle
      const missed = id
        ? data.score
          ? old.missed.filter((p) => p !== id)
          : [id, ...old.missed.filter((p) => p !== id)]
        : old.missed
      const seen = id && data.rated ? [...old.seen, id] : old.seen
      if (id && !data.rated) return { ...old, missed }
      const history = [{ ...data, before, change, when: Date.now() }, ...old.history]
      // Keep long puzzle streaks from displacing the other formats' game replays.
      const totals = { ...old.totals }
      const previous = totals[data.pool] ?? { count: 0, wins: 0, peak: 1200 }
      if (data.rated)
        totals[data.pool] = {
          count: previous.count + 1,
          wins: previous.wins + Number(data.score === 1),
          peak: Math.max(previous.peak, before + change),
        }
      let kept = 0
      return {
        ratings: { ...old.ratings, [data.pool]: before + change },
        history: history.filter((g) => g.pool !== data.pool || ++kept <= 250),
        missed,
        seen,
        totals,
      }
    })
    return change
  }
  const shared = { prefs, book, log }
  const games = book.history.filter((g) => g.pool === pool)
  const rated = games.filter((g) => g.rated)
  const { count, wins, peak } = book.totals?.[pool] ?? { count: 0, wins: 0, peak: 1200 }
  const stats = rated.slice(0, 40).reverse()
  const values = [stats[0]?.before ?? 1200, ...stats.map((g) => g.before + g.change)]
  const min = Math.min(...values) - 10,
    max = Math.max(...values) + 10
  const points = values
    .map((v, i) =>
      [(i * 600) / Math.max(1, values.length - 1), 115 - (110 * (v - min)) / (max - min)].join(','),
    )
    .join(' ')
  return (
    <div
      onPointerDown={() => {
        if (prefs.sound) unlock()
      }}
    >
      <header>
        <div className="bar">
          <a className="brand row" href="#play">
            <img src="/knight.svg" alt="" />
            ChessTopia
          </a>
          <nav>
            {navItems.map(([key, Icon]) => (
              <a
                href={'#' + key}
                key={key}
                className={'row ' + (section === key ? 'current' : '')}
                aria-current={section === key ? 'page' : undefined}
                onClick={() => view(undefined)}
              >
                <Icon size={20} />
                {key[0].toUpperCase() + key.slice(1)}
              </a>
            ))}
          </nav>
          <div className="tools row">
            <IconButton
              label={prefs.sound ? 'Mute sound' : 'Enable sound'}
              onClick={() => patch({ sound: !prefs.sound })}
            >
              {prefs.sound ? <Volume2 /> : <VolumeX />}
            </IconButton>
            <IconButton label="Customize board and pieces" onClick={() => show('custom')}>
              <Palette />
            </IconButton>
            <span className="divider" />
            <button className="profile" aria-label="Your profile" onClick={() => show('profile')}>
              <Avatar id={prefs.avatar} />
              <ChevronDown size={16} />
            </button>
          </div>
        </div>
      </header>
      {warning && <p role="alert">Browser storage is full or unavailable. Changes may not save.</p>}
      {review ? (
        <Play key="review" {...shared} review={review} exit={() => view(undefined)} />
      ) : section === 'puzzles' && mode === 'losses' ? (
        <LossPuzzles book={book} prefs={prefs} gameId={gameId} />
      ) : page === 'puzzles' ? (
        <Puzzles {...shared} />
      ) : page === 'progress' ? (
        <main className="progress">
          <h1>Your progress</h1>
          <div className="pools">
            {formats.map((f, i) => {
              const Icon = [Rabbit, Zap, Timer, Clock, Infinite, Puzzle][i]
              return (
                <button className={f === pool ? 'chosen' : ''} key={f} onClick={() => focus(f)}>
                  <span className="row">
                    <Icon size={17} />
                    {f}
                  </span>
                  <strong>{book.ratings[f]}</strong>
                </button>
              )
            })}
          </div>
          <div className="panel trend">
            <h2>{pool} rating</h2>
            <div className="numbers row">
              <span>
                <b>{count}</b>
                {pool === 'Puzzles' ? 'Attempts' : 'Rated games'}
              </span>
              <span>
                <b>{wins}</b>
                {pool === 'Puzzles' ? 'Solved' : 'Wins'}
              </span>
              <span>
                <b>{count ? Math.round((wins / count) * 100) + '%' : '—'}</b>
                {pool === 'Puzzles' ? 'Accuracy' : 'Win rate'}
              </span>
              <span>
                <b>{peak}</b>Peak
              </span>
            </div>
            {rated.length ? (
              <>
                <svg
                  width="100%"
                  height="125"
                  viewBox="0 0 600 125"
                  preserveAspectRatio="none"
                  aria-label="Recent ratings"
                >
                  <polyline
                    points={points}
                    fill="none"
                    stroke="#b99aff"
                    strokeWidth="3"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                <div className="row between">
                  <small>{values[0]}</small>
                  <small>Last {stats.length} results</small>
                  <small>{values.at(-1)}</small>
                </div>
              </>
            ) : (
              <p>
                Complete {pool === 'Puzzles' ? 'a puzzle' : 'a rated ' + pool.toLowerCase() + ' game'} to
                start your chart.
              </p>
            )}
          </div>
          <div className="panel history">
            <h2>Recent results</h2>
            {games.length === 0 && (
              <a className="row" href={pool === 'Puzzles' ? '#puzzles' : '#play'}>
                {pool === 'Puzzles' ? 'Solve puzzles' : 'Play a bot'}
                <ChevronRight />
              </a>
            )}
            {games.slice(0, 40).map((g, i) => (
              <button
                key={i}
                disabled={!!g.puzzle}
                onClick={() => {
                  view(g)
                  window.scrollTo(0, 0)
                }}
              >
                {g.puzzle ? <Puzzle /> : <Avatar id={g.bot!} />}
                <span>
                  {g.puzzle ? '#' + g.puzzle : bots[g.bot!].name} · {g.opponent}
                  <small>
                    {g.time ? control(g.time) + ' · ' : ''}
                    {g.puzzleTime && clock(g.puzzleTime.elapsed) + ' · '}
                    {new Date(g.when).toLocaleDateString()}
                  </small>
                </span>
                <span className="push">
                  {g.score === 1
                    ? g.puzzle
                      ? 'Solved'
                      : 'Won'
                    : g.score === 0
                      ? g.puzzle
                        ? 'Missed'
                        : 'Lost'
                      : 'Draw'}
                </span>
                <span className={g.change > 0 ? 'good' : g.change < 0 ? 'loss' : ''}>
                  {g.rated ? signed(g.change) : 'Practice'}
                </span>
                {!g.puzzle && <ChevronRight size={17} />}
              </button>
            ))}
          </div>
        </main>
      ) : (
        <Play {...shared} exit={() => {}} />
      )}
      {modal && (
        <Profile
          prefs={prefs}
          patch={patch}
          close={() => show('')}
          custom={modal === 'custom'}
          offline={offline}
        />
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
