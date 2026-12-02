import { SoundIcon } from './Icons'
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { startPresence } from '../game/presence'
import { sound } from '../game/sound'
import { useGame, perSecond, multiplier, moodLabel, bonuses, capacity } from '../game/store'
import { GOAL } from '../game/prestige'
import { fmt, fmtRate } from '../game/format'
import { GaletIcon, LogoMark } from './Boil'
import { tr } from '../i18n'

export function Logo() {
  return (
    <div className="logo">
      <LogoMark />
      <div className="logo__text">
        <div className="logo__title">PET THE OTTER.</div>
        <div className="logo__sub">{tr('chapitre 1 · la flaque')}</div>
      </div>
    </div>
  )
}

export function Counter() {
  // on s'abonne au texte affiché, pas au nombre : rien à refaire tant qu'il ne change pas
  const galets = useGame(s => fmt(s.galets))
  const rate = useGame(s => perSecond(s))
  return (
    <div className="counter">
      <div className="counter__row">
        <GaletIcon />
        <div className="counter__value">{galets}</div>
      </div>
      <div className="counter__rate">+ {fmtRate(rate)} {tr('galets / s')}</div>
      <Reservoir />
    </div>
  )
}

/** Jauge de la flaque : combien elle contient encore, et l'objectif du milliard. */
function Reservoir() {
  const galets = useGame(s => fmt(s.galets))
  const cap = useGame(s => capacity(s))
  const full = useGame(s => s.galets >= capacity(s) * 0.999)
  const fill = useGame(s => Math.round(Math.min(1, s.galets / capacity(s)) * 500) / 5)
  return (
    <div className="reservoir" title={tr('au-delà, les galets débordent ; les grandes marées agrandissent la flaque')}>
      <div className="reservoir__bar">
        <div className="reservoir__fill" style={{ width: `${fill}%` }} />
      </div>
      <div className="reservoir__label">
        {full ? tr('la flaque est pleine') : <><span className="reservoir__word">{tr('flaque')} </span>{galets} / {fmt(cap)}</>}<span className="reservoir__goal"> {tr('· objectif')} {fmt(GOAL)}</span>
      </div>
    </div>
  )
}

export function Mood() {
  const humeur = useGame(s => Math.round(s.humeur * 2) / 2)
  const moodBonus = useGame(s => bonuses(s).mood)
  return (
    <div className="mood">
      <div className="mood__row">
        <div>{tr('humeur')}</div>
        <div>{moodLabel(humeur)} · ×{multiplier(humeur, moodBonus)}</div>
      </div>
      <div className="gauge">
        <div className="gauge__fill" style={{ width: `${humeur}%` }} />
      </div>
    </div>
  )
}

export function Toast() {
  const toast = useGame(s => s.toast)
  const dismiss = useGame(s => s.dismissToast)
  const box = useRef<HTMLDivElement>(null)
  // sur un écran étroit (portable), une longue notification passerait sur les options en bas à gauche ou sur le
  // mini-classement : elle monte alors juste au-dessus d'eux
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const place = () => {
      el.style.bottom = ''
      if (getComputedStyle(el).bottom === 'auto') return
      const r = el.getBoundingClientRect()
      let lift = 0
      for (const q of document.querySelectorAll('.extras, .mini')) {
        const o = q.getBoundingClientRect()
        if (r.left < o.right && r.right > o.left && r.bottom > o.top) lift = Math.max(lift, r.bottom - o.top + 14)
      }
      if (lift) el.style.bottom = `${parseFloat(getComputedStyle(el).bottom) + lift}px`
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [toast])
  if (!toast) return null
  return (
    <div className="toast" ref={box} key={toast.id} onClick={dismiss} role="status" title={tr('toucher pour fermer')}>
      <div className="toast__dot" />
      <div>{toast.text}</div>
    </div>
  )
}

export function Gains() {
  const gains = useGame(s => s.gains)
  return (
    <>
      {gains.map(g => (
        // affiché bien au-dessus du point de clic, pour ne pas se perdre dans les loutres
        <div key={g.id} className={'gain' + (g.text.endsWith('!') ? ' gain--crit' : '')} style={{ left: g.x, top: g.y - 64, ['--r' as string]: `${g.rot}deg` }}>
          {g.text !== 'plein' && <GaletIcon size={22} mono />}
          <span>{g.text}</span>
        </div>
      ))}
    </>
  )
}

/** Le son : un clic sur « son » le coupe ou le remet, le curseur règle le volume. */
export function SoundToggle() {
  const muted = useSyncExternalStore(sound.subscribe, () => sound.muted)
  const volume = useSyncExternalStore(sound.subscribe, () => sound.volume)
  const shown = muted ? 0 : volume
  return (
    <div className="sound">
      <button className="btn-s sound-toggle" title={muted ? tr('remettre le son') : tr('couper le son')} onClick={() => sound.setMuted(!muted)} aria-pressed={!muted}>
        <SoundIcon muted={muted} />{muted ? tr('son coupé') : tr('son {0} %', Math.round(volume * 100))}
      </button>
      <input className="sound__range" type="range" min={0} max={100} step={5} value={Math.round(shown * 100)} aria-label={tr('Volume')}
        style={{ '--v': `${shown * 100}%` } as React.CSSProperties}
        onChange={e => sound.setVolume(Number(e.target.value) / 100)} />
    </div>
  )
}

/** « 12 loutres en ligne » : joueurs connectés en ce moment (caché si la présence n'est pas configurée). */
export function OnlineCount() {
  const [n, setN] = useState<number | null>(null)
  useEffect(() => startPresence(setN), [])
  if (n === null) return null
  return (
    <div className="online" title={tr('joueurs connectés en ce moment')}>
      <span className="online__dot" />
      {n}<span className="online__word"> {tr('loutre')}{n > 1 ? 's' : ''}</span> {tr('en ligne')}</div>
  )
}
