import { useState, type ReactNode } from 'react'
import {
  Bot as BotIcon,
  ChevronDown,
  ChevronRight,
  Clock3,
  SlidersHorizontal,
  Swords,
  Check,
  Shuffle,
  Shield,
  WandSparkles,
  Scale,
  Infinity as Infinite,
} from 'lucide-react'
import { bots, times, control, delta, format, signed, type Settings } from './core'
import { Avatar, Modal, RatingInfo, Strength, Toggle } from './ui'
import Piece from './Piece'
const styles = { Attacking: Swords, Defensive: Shield, Tricky: WandSparkles, Balanced: Scale }

export function Rival({ config, change }: { config: Settings; change?: () => void }) {
  const bot = bots[config.bot],
    Style = styles[bot.style]
  return (
    <div className="rival">
      <Avatar id={config.bot} className="portrait" />
      <div className="rivalInfo">
        <h2>{bot.name}</h2>
        <div className="row">
          <Strength rating={config.rating} />
          <span className="style">
            <Style size={15} />
            {bot.style}
          </span>
        </div>
        {change && (
          <button onClick={change}>
            Change bot <ChevronDown size={15} />
          </button>
        )}
      </div>
    </div>
  )
}
export function Setup({
  config,
  set,
  rating,
  start,
  children,
}: {
  config: Settings
  set: (s: Settings) => void
  rating: number
  start: () => void
  children?: ReactNode
}) {
  const [modal, show] = useState('')
  const [draft, pick] = useState(config)
  const update = (s: Partial<Settings>) => set({ ...config, ...s })
  const pool = format(config.time)
  const bot = bots[draft.bot]
  const close = () => show('')
  return (
    <aside className="panel setup">
      <div className="row heading">
        <BotIcon />
        <h1>Play vs Bot</h1>
        {children}
      </div>
      <Rival
        config={config}
        change={() => {
          pick(config)
          show('bot')
        }}
      />
      <section>
        <h3>Time control</h3>
        <button
          className="select row"
          onClick={() => {
            pick(config)
            show('time')
          }}
        >
          {config.time[0] ? <Clock3 /> : <Infinite />}
          <b>{control(config.time)}</b>
          <span className="muted">{pool}</span>
          <ChevronDown size={18} />
        </button>
      </section>
      <section>
        <h3>Play as</h3>
        <div className="side">
          {(['w', 'random', 'b'] as const).map((s, i) => (
            <button
              key={s}
              className={s === config.side ? 'active' : ''}
              aria-pressed={s === config.side}
              onClick={() => update({ side: s })}
            >
              {s === 'random' ? <Shuffle size={18} /> : <Piece type="k" color={s} />}{' '}
              {['White', 'Random', 'Black'][i]}
            </button>
          ))}
        </div>
      </section>
      <div className="settings">
        <div className="row rated">
          <span>Rated game</span>
          <RatingInfo rating={rating} opponent={config.rating} />
          <Toggle
            label="Rated game"
            checked={config.rated}
            change={(rated) => update({ rated, ...(rated ? { hints: false, takebacks: false } : {}) })}
          />
        </div>
        {config.rated ? (
          <div className="forecast">
            {pool} · {rating}{' '}
            <span>
              Win <em>{signed(delta(rating, config.rating, 1))}</em>
            </span>
            <span>
              Loss <em>{signed(delta(rating, config.rating, 0))}</em>
            </span>
          </div>
        ) : (
          <small>Practice without rating changes</small>
        )}
        <button className="options row" onClick={() => show('options')}>
          <SlidersHorizontal size={19} />
          Game settings
          <ChevronRight size={18} />
        </button>
      </div>
      <button className="primary start" onClick={start}>
        <Swords />
        Start game
        <span className="mobileSummary">
          {' '}
          · {control(config.time)} · {config.rated ? 'Rated' : 'Practice'}
        </span>
      </button>
      {modal === 'bot' && (
        <Modal title="Choose a bot" close={close}>
          <div className="roster">
            {bots
              .map((b, i) => ({ ...b, i }))
              .sort((a, b) => a.rating - b.rating)
              .map((b) => (
                <button
                  key={b.i}
                  className={draft.bot === b.i ? 'chosen' : ''}
                  onClick={() => pick({ ...draft, bot: b.i, rating: b.rating })}
                >
                  <Avatar id={b.i} />
                  <span>
                    {b.name} <small>{b.rating}</small>
                  </span>
                  <small>{b.style}</small>
                </button>
              ))}
          </div>
          <div className="bio">{bot.bio}</div>
          <div className="row between">
            <h3>Bot strength</h3>
            {rating >= 400 && rating <= 2400 && (
              <button className="matchMe" onClick={() => pick({ ...draft, rating })}>
                Match my {rating}
              </button>
            )}
            <Strength rating={draft.rating} />
          </div>
          <input
            aria-label="Bot strength"
            type="range"
            min="400"
            max="2400"
            step="1"
            value={draft.rating}
            onChange={(e) => pick({ ...draft, rating: +e.target.value })}
          />
          <button
            className="primary"
            onClick={() => {
              set(draft)
              close()
            }}
          >
            Choose {bot.name}
          </button>
        </Modal>
      )}
      {modal === 'time' && (
        <Modal title="Time control" close={close}>
          {['Bullet', 'Blitz', 'Rapid', 'Classical', 'Untimed'].map((name) => (
            <div key={name}>
              <h3>{name}</h3>
              <div className="times">
                {times
                  .filter((t) => format(t) === name)
                  .map((t) => (
                    <button
                      key={control(t)}
                      className={control(config.time) === control(t) ? 'chosen' : ''}
                      onClick={() => {
                        update({ time: t })
                        close()
                      }}
                    >
                      {control(t)}
                    </button>
                  ))}
              </div>
            </div>
          ))}
          <small>10 + 5 gives you 10 minutes and adds 5 seconds after each move.</small>
        </Modal>
      )}
      {modal === 'options' && (
        <Modal title="Game settings" close={close}>
          <Toggle
            label="Rated game"
            checked={config.rated}
            sub="Only unassisted games count toward your rating."
            change={(rated) => update({ rated, ...(rated ? { hints: false, takebacks: false } : {}) })}
          />
          <Toggle
            label="Allow takebacks"
            checked={config.takebacks}
            sub="Undo your last turn in practice."
            change={(takebacks) => update({ takebacks, ...(takebacks ? { rated: false } : {}) })}
          />
          <Toggle
            label="Allow hints"
            checked={config.hints}
            sub="Ask for a suggested move in practice."
            change={(hints) => update({ hints, ...(hints ? { rated: false } : {}) })}
          />
          <button className="primary" onClick={close}>
            <Check />
            Done
          </button>
        </Modal>
      )}
    </aside>
  )
}
