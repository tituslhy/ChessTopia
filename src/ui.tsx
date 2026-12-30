import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent,
} from 'react'
import { Chess, SQUARES, type Color, type Square } from 'chess.js'
import { X, Check, Signal, CircleHelp } from 'lucide-react'
import { boards, bots, delta, signed, type Prefs } from './core'
import Piece, { pieceSets } from './Piece'

export function Avatar({ id, className = '' }: { id: number; className?: string }) {
  const at = (n: number) => 0.45 + 49.55 * n + '%'
  return (
    <span
      aria-hidden
      className={'avatar ' + className}
      style={{ backgroundPosition: at(id % 3) + ' ' + at(Math.floor(id / 3)) }}
    />
  )
}
export function IconButton({
  label,
  onClick,
  children,
  disabled = false,
}: {
  label: string
  onClick: () => void
  children: ReactNode
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      className="icon"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialogContent">
        <div className="row between">
          <h2>{title}</h2>
          <IconButton label="Close" onClick={close}>
            <X />
          </IconButton>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Toggle({
  label,
  sub,
  checked,
  change,
  disabled = false,
}: {
  label: string
  sub?: string
  checked: boolean
  change: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <button
      className="toggle row between"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      onClick={() => change(!checked)}
    >
      <span>
        {label}
        {sub && <small>{sub}</small>}
      </span>
      <i />
    </button>
  )
}
export function RatingInfo({
  rating,
  opponent,
  puzzle = false,
}: {
  rating: number
  opponent: number
  puzzle?: boolean
}) {
  const [open, set] = useState(false)
  return (
    <>
      <IconButton label="How ratings work" onClick={() => set(true)}>
        <CircleHelp size={16} />
      </IconButton>
      {open && (
        <Modal title="How ratings work" close={() => set(false)}>
          <p>
            You start at 1200 in each time format and in puzzles. Each rating changes independently using
            Elo. Bot ratings estimate playing strength. A bot at 1200 may still play differently from a
            1200 player on another site.
          </p>
          {!puzzle && (
            <p>
              Maia suggests moves based on the bot’s rating, style and time control. Stockfish checks
              those moves for tactical mistakes. Stronger bots rule out more costly mistakes.
            </p>
          )}
          <div className="infoBox">
            <b>
              You {rating} · {puzzle ? 'Puzzle' : 'Bot'} {opponent}
            </b>
            <div className="row between">
              {[
                [1, puzzle ? 'At target' : 'Win'],
                ...(puzzle ? [] : [[0.5, 'Draw']]),
                [0, puzzle ? 'Miss' : 'Loss'],
              ].map(([score, label]) => (
                <span key={label}>
                  {label} <strong>{signed(delta(rating, opponent, +score))}</strong>
                </span>
              ))}
            </div>
          </div>
          {puzzle && (
            <p>
              Targets depend on difficulty and solution length. Solve in half the target time for a 25%
              boost. You earn the base points at target time. Credit decreases gradually to half at
              double the target, with at least one point for every rated solve. Speed never changes the
              cost of a miss.
            </p>
          )}
          <p>
            At equal ratings, the base gain and loss are both 16. Against a weaker opponent you’re
            expected to win, so a win earns less and a loss costs more. Against a stronger opponent the
            reverse applies.
          </p>
          <p>
            {puzzle
              ? 'Only the first attempt counts. A wrong move, hint or revealed solution counts as a miss. Keep trying for practice.'
              : 'Only rated games count. Enabling hints or takebacks makes the game unrated. The format uses the starting time plus 40 increments.'}
          </p>
        </Modal>
      )}
    </>
  )
}
export function Profile({
  prefs,
  patch,
  close,
  custom,
  offline,
}: {
  prefs: Prefs
  patch: (p: Partial<Prefs>) => void
  close: () => void
  custom: boolean
  offline: string
}) {
  return (
    <Modal title={custom ? 'Board & pieces' : 'Your profile'} close={close}>
      {custom ? (
        <>
          <h3>Board theme</h3>
          <div className="themes">
            {boards.map(([name, light, dark], i) => (
              <button
                className={i === prefs.board ? 'chosen' : ''}
                key={name}
                onClick={() => patch({ board: i })}
              >
                <span
                  style={{
                    background:
                      'repeating-conic-gradient(' + dark + ' 0 25%,' + light + ' 0 50%) 0 0/50% 100%',
                  }}
                >
                  {prefs.board === i && <Check />}
                </span>
                {name}
              </button>
            ))}
          </div>
          <h3>Piece set</h3>
          <div className="sets">
            {pieceSets.map((name, i) => (
              <button
                key={name}
                className={prefs.set === i ? 'chosen' : ''}
                onClick={() => patch({ set: i })}
              >
                <div style={{ background: boards[prefs.board][1] }}>
                  <Piece type="n" color="w" set={i} />
                  <Piece type="k" color="b" set={i} />
                </div>
                {name}
              </button>
            ))}
          </div>
          <Toggle label="Coordinates" checked={prefs.coords} change={(coords) => patch({ coords })} />
          <Toggle label="Show legal moves" checked={prefs.legal} change={(legal) => patch({ legal })} />
          <Toggle label="Highlight last move" checked={prefs.last} change={(last) => patch({ last })} />
        </>
      ) : (
        <>
          <label>
            Display name
            <input
              maxLength={20}
              defaultValue={prefs.name}
              onChange={(e) => patch({ name: e.target.value.trim() || 'You' })}
            />
          </label>
          <h3>Avatar</h3>
          <div className="avatars">
            {bots.map((b, i) => (
              <button
                key={i}
                aria-label={b.name}
                className={prefs.avatar === i ? 'chosen' : ''}
                onClick={() => patch({ avatar: i })}
              >
                <Avatar id={i} />
              </button>
            ))}
          </div>
          <Toggle label="Sound effects" checked={prefs.sound} change={(sound) => patch({ sound })} />
          <div className="infoBox">
            <b>{offline}</b>
            <p>Your games, ratings and preferences are stored in this browser.</p>
          </div>
          <small>
            Powered by{' '}
            <a href="/engine-source.txt" target="_blank">
              Maia-3 and Stockfish
            </a>{' '}
            and{' '}
            <a href="https://database.lichess.org/#puzzles" target="_blank">
              Lichess puzzles
            </a>
          </small>
        </>
      )}
      <button className="primary" onClick={close}>
        Done
      </button>
    </Modal>
  )
}
export function Strength({ rating }: { rating: number }) {
  return (
    <span className="strength">
      <Signal size={18} strokeWidth={3} />
      {rating}
    </span>
  )
}

export function useMoveKeys(
  enabled: boolean,
  at: number,
  last: number,
  jump: (ply: number) => void,
  first = 0,
) {
  const navigate = useEffectEvent((e: KeyboardEvent) => {
    if (
      e.defaultPrevented ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      document.querySelector('dialog[open]') ||
      (e.target instanceof HTMLElement &&
        (e.target.isContentEditable || e.target.matches('input,select,textarea')))
    )
      return
    const target =
      e.key === 'ArrowLeft'
        ? at - 1
        : e.key === 'ArrowRight'
          ? at + 1
          : e.key === 'Home'
            ? first
            : e.key === 'End'
              ? last
              : undefined
    if (target === undefined) return
    e.preventDefault()
    if (target >= first && target <= last && target !== at) jump(target)
  })
  useEffect(() => {
    if (!enabled) return
    const handle = (e: KeyboardEvent) => navigate(e)
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [enabled])
}

const pieceNames = { p: 'pawn', q: 'queen', b: 'bishop', k: 'king', r: 'rook', n: 'knight' }
function Arrow({ mark, orientation }: { mark: string; orientation: Color }) {
  function center(square: string) {
    const file = square.charCodeAt(0) - 97
    const rank = Number(square[1]) - 1
    return orientation === 'w' ? [file + 0.5, 7.5 - rank] : [7.5 - file, rank + 0.5]
  }
  const [x, y] = center(mark)
  const [tx, ty] = center(mark.slice(2))
  const length = Math.hypot(tx - x, ty - y)
  if (!length)
    return <circle cx={x} cy={y} r=".43" stroke="currentColor" strokeWidth=".085" fill="none" />
  const angle = (Math.atan2(ty - y, tx - x) * 180) / Math.PI
  return (
    <path
      transform={`translate(${x} ${y}) rotate(${angle})`}
      d={`M0 -.085 H${length - 0.4} V-.23 L${length + 0.06} 0 L${length - 0.4} .23 V.085 H0 A.085 .085 0 0 1 0 -.085`}
      fill="currentColor"
    />
  )
}

// Show the union of destinations reachable after any legal reply. This also
// permits recaptures onto friendly pieces and en passant before the pawn moves.
function destinations(chess: Chess, from: Square, premoving: boolean) {
  if (!premoving) return chess.moves({ square: from, verbose: true })
  const targets = new Map<Square, { to: Square; lan: string; promotion?: string }>()
  for (const reply of chess.moves({ verbose: true })) {
    const after = new Chess(reply.after)
    for (const move of after.moves({ square: from, verbose: true })) targets.set(move.to, move)
  }
  return [...targets.values()]
}

export function Board({
  chess,
  orientation,
  prefs,
  move,
  premoveSide,
  premove = '',
  queue,
  recommendation = '',
  tip = '',
  bad = '',
  overlay,
}: {
  chess: Chess
  orientation: Color
  prefs: Prefs
  move?: (uci: string) => void
  premoveSide?: Color
  premove?: string
  queue?: (uci: string) => void
  recommendation?: string
  tip?: string
  bad?: string
  overlay?: ReactNode
}) {
  const [from, select] = useState<Square>()
  const [promote, promoteAt] = useState('')
  const [drag, setDrag] = useState<{ square: Square; x: number; y: number }>()
  const [marks, setMarks] = useState<string[]>([])
  const [preview, setPreview] = useState('')
  const drawing = useRef<Square | null>(null)
  const input = premoveSide ? queue : move
  const player = premoveSide ?? chess.turn()
  const press = useRef<{ square: Square; x: number; y: number; selected: boolean } | null>(null)
  const last = useMemo(() => chess.history({ verbose: true }).at(-1), [chess])
  const fen = chess.fen()
  const previousPremoveSide = useRef(premoveSide)
  useEffect(() => {
    // A reply can arrive between the two taps or during a drag.
    const keepSelection =
      previousPremoveSide.current === player && move && from && chess.get(from)?.color === player
    previousPremoveSide.current = premoveSide
    if (!keepSelection) {
      select(undefined)
      setDrag(undefined)
      press.current = null
    }
    promoteAt('')
    drawing.current = null
    setPreview('')
    setMarks([])
  }, [fen, orientation, !!input, premoveSide])
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      queue?.('')
      select(undefined)
      setMarks([])
      setPreview('')
      drawing.current = null
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [queue])
  const legal = useMemo(
    () => (from ? destinations(chess, from, !!premoveSide) : []),
    [chess, from, premoveSide],
  )
  function play(s: Square) {
    if (!input) return
    const candidate = legal.find((m) => m.to === s)
    if (candidate) {
      if (candidate.promotion) promoteAt(from! + s)
      else input(candidate.lan)
      select(undefined)
    } else select(chess.get(s)?.color === player && s !== from ? s : undefined)
  }
  function down(e: PointerEvent<HTMLButtonElement>, s: Square) {
    if (!e.isPrimary) return
    if (e.button === 2 || e.buttons & 2 || (e.button === 0 && (e.ctrlKey || e.shiftKey))) {
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      drawing.current = s
      setPreview(s + s)
      return
    }
    if (e.button !== 0) return
    setMarks([])
    if (premove) queue?.('')
    if (!input) return
    if (chess.get(s)?.color !== player || legal.some((m) => m.to === s)) {
      play(s)
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    press.current = { square: s, x: e.clientX, y: e.clientY, selected: s === from }
    select(s)
  }
  function pointer(e: PointerEvent, up: boolean) {
    if (!drawing.current && !press.current) return
    // Use board coordinates even while the starting tile has captured the pointer.
    const rect = e.currentTarget.getBoundingClientRect()
    const file = Math.floor((8 * (e.clientX - rect.left)) / rect.width)
    const rank = Math.floor((8 * (e.clientY - rect.top)) / rect.height)
    const i = rank * 8 + file
    const target =
      file >= 0 && file < 8 && rank >= 0 && rank < 8
        ? SQUARES[orientation === 'w' ? i : 63 - i]
        : undefined
    if (drawing.current && e.isPrimary) {
      const mark = target ? drawing.current + target : ''
      if (!up) return setPreview(mark)
      if (mark && mark.slice(0, 2) === mark.slice(2) && premove) queue?.('')
      else if (mark)
        setMarks((old) => (old.includes(mark) ? old.filter((m) => m !== mark) : [...old, mark]))
      drawing.current = null
      setPreview('')
      return
    }
    if (!press.current || !e.isPrimary) return
    const { square, x, y, selected } = press.current
    const moved = Math.hypot(x - e.clientX, y - e.clientY) > 5
    if (!up) {
      if (moved) setDrag({ square, x: e.clientX, y: e.clientY })
      return
    }
    if (target && moved && target !== square) play(target)
    else if (selected && !moved) select(undefined)
    setDrag(undefined)
    press.current = null
  }
  const colors = boards[prefs.board]
  const checked = chess.isCheck()
  return (
    <div
      className={'board' + (input ? ' live' : '')}
      onContextMenu={(e) => e.preventDefault()}
      onPointerMove={(e) => pointer(e, false)}
      onPointerUp={(e) => pointer(e, true)}
      onPointerCancel={() => {
        press.current = null
        drawing.current = null
        setPreview('')
        setDrag(undefined)
      }}
    >
      {(orientation === 'w' ? SQUARES : [...SQUARES].reverse()).map((s, i) => {
        const p = chess.get(s),
          light = ((i % 8) + Math.floor(i / 8)) % 2 === 0
        const dest = prefs.legal && legal.some((m) => m.to === s)
        const check = checked && p?.type === 'k' && p.color === chess.turn()
        const cls =
          bad === s || check
            ? 'alarm'
            : s === from
              ? 'selected'
              : premove.includes(s)
                ? 'queued'
                : tip.includes(s)
                  ? 'tip'
                  : prefs.last && (last?.to === s || last?.from === s)
                    ? 'last'
                    : ''
        return (
          <button
            type="button"
            key={s}
            data-square={s}
            aria-disabled={!input}
            tabIndex={input ? 0 : -1}
            aria-label={
              s + (p ? ' ' + (p.color === 'w' ? 'white ' : 'black ') + pieceNames[p.type] : '')
            }
            className={'tile ' + cls}
            onPointerDown={(e) => down(e, s)}
            onClick={(e) => {
              if (e.detail === 0) {
                if (premove) queue?.('')
                play(s)
              }
            }}
            style={{ backgroundColor: colors[light ? 1 : 2], color: colors[light ? 2 : 1] }}
          >
            {prefs.coords && i % 8 === 0 && <i>{s[1]}</i>}
            {prefs.coords && i >= 56 && <i className="file">{s[0]}</i>}
            {p && (
              <Piece
                className={drag?.square === s ? 'ghost' : 'piece'}
                color={p.color}
                type={p.type}
                set={prefs.set}
              />
            )}
            {dest && <span className={p ? 'capture' : 'dot'} />}
          </button>
        )
      })}
      {(marks.length > 0 || preview || premove || recommendation) && (
        <svg aria-hidden="true" className="arrows" viewBox="0 0 8 8">
          {recommendation && (
            <g color="#087849">
              <Arrow mark={recommendation} orientation={orientation} />
            </g>
          )}
          {premove && (
            <g color="#d11748">
              <Arrow mark={premove} orientation={orientation} />
            </g>
          )}
          {marks.map((mark) => (
            <Arrow key={mark} mark={mark} orientation={orientation} />
          ))}
          {preview && <Arrow mark={preview} orientation={orientation} />}
        </svg>
      )}
      {drag && chess.get(drag.square) && (
        <div className="drag" style={{ left: drag.x, top: drag.y }}>
          <Piece {...chess.get(drag.square)!} set={prefs.set} />
        </div>
      )}
      {promote && (
        <Modal title="Promote pawn" close={() => promoteAt('')}>
          <div className="row promote">
            {(['q', 'r', 'b', 'n'] as const).map((type) => (
              <button
                key={type}
                aria-label={pieceNames[type]}
                onClick={() => {
                  input?.(promote + type)
                  promoteAt('')
                }}
              >
                <Piece type={type} color={player} set={prefs.set} />
              </button>
            ))}
          </div>
        </Modal>
      )}
      {overlay && <div className="cover">{overlay}</div>}
    </div>
  )
}
