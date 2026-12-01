import { useState } from 'react'
import { useGame } from '../game/store'
import { GREYS } from '../game/casino'
import { pay, take } from '../game/wallet'
import { fmt } from '../game/format'
import { sound } from '../game/sound'
import { gameBus } from './casinoBus'
import { useBets } from './useBets'
import { tr } from '../i18n'

// ——— Le casino : choisir un jeu, puis la roulette et le chō-han.
// Les mises se prennent dans la réserve de galets ; les gains sont limités par la flaque.

type Game = 'blackjack' | 'roulette' | 'chohan'

/** Vue de l'entrée du casino : les jeux achetés, et ceux qui restent à acheter. */
export function CasinoPanel() {
  const venue = useGame(s => s.venue)
  const owned = useGame(s => s.owned)
  if (venue !== 'casino') return null
  const games: { id: Game; name: string; desc: string }[] = [
    { id: 'blackjack', name: tr('Blackjack'), desc: tr('atteindre 21 sans le dépasser, contre le croupier') },
    { id: 'roulette', name: tr('Roulette'), desc: tr('gris ou noir, pair ou impair, ou un seul numéro') },
    { id: 'chohan', name: tr('Chō-han'), desc: tr('deux dés sous un gobelet : la somme est-elle paire ou impaire ?') },
  ]
  return (
    <div className="bj" role="dialog" aria-label={tr('Le casino')}>
      <div className="bj__head">
        <b>{tr('カジノ · le casino')}</b>
        <button className="btn-s" onClick={() => useGame.setState({ venue: 'none' })}>{tr('sortir')}</button>
      </div>
      <div className="casino__games">
        {games.map(g => {
          const has = (owned[g.id] || 0) > 0
          return (
            <button key={g.id} className="casino__game" disabled={!has} onClick={() => useGame.setState({ venue: g.id })}>
              <b>{g.name}</b>
              <span>{has ? g.desc : tr('à acheter dans la boutique (Décors)')}</span>
            </button>
          )
        })}
      </div>
      <div className="bj__rules">{tr('astuce : on peut aussi cliquer directement sur une table')}</div>
    </div>
  )
}

// ——— Roulette européenne (37 cases). Les cases « grises » remplacent le rouge (noir et blanc).
type RBet = { kind: 'gris' | 'noir' | 'pair' | 'impair' | 'manque' | 'passe' | 'plein'; n?: number }
const LABEL: Record<RBet['kind'], string> = { gris: tr('gris'), noir: tr('noir'), pair: tr('pair'), impair: tr('impair'), manque: '1–18', passe: '19–36', plein: tr('numéro') }
const wins = (b: RBet, n: number) => {
  if (b.kind === 'plein') return n === b.n
  if (n === 0) return false
  return b.kind === 'gris' ? GREYS.has(n) : b.kind === 'noir' ? !GREYS.has(n)
    : b.kind === 'pair' ? n % 2 === 0 : b.kind === 'impair' ? n % 2 === 1
    : b.kind === 'manque' ? n <= 18 : n >= 19
}

export function Roulette() {
  const venue = useGame(s => s.venue)
  const { amount, chips, galets } = useBets()
  const [bet, setBet] = useState<RBet>({ kind: 'gris' })
  const [spinning, setSpinning] = useState(false)
  const [last, setLast] = useState<{ n: number; text: string } | null>(null)
  const [num, setNum] = useState(7)
  if (venue !== 'roulette') return null

  const spin = () => {
    if (spinning || !take(amount)) return
    const n = Math.floor(Math.random() * 37)
    setSpinning(true)
    setLast(null)
    gameBus.spin?.(n)
    sound.buy(3)
    window.setTimeout(() => {
      const ok = wins(bet, n)
      const mult = bet.kind === 'plein' ? 36 : 2
      if (ok) { pay(amount * mult); sound.success() } else sound.nope()
      setLast({ n, text: ok ? tr('Gagné : +{0} galets.', fmt(amount * (mult - 1))) : tr('Perdu : {0} galets.', fmt(amount)) })
      setSpinning(false)
    }, 4300)
  }
  const kinds: RBet['kind'][] = ['gris', 'noir', 'pair', 'impair', 'manque', 'passe', 'plein']

  return (
    <div className="bj" role="dialog" aria-label={tr('Roulette')}>
      <div className="bj__head">
        <b>{tr('Roulette')}</b>
        <span className="bj__rules">{tr('un numéro paie 35 pour 1 · le reste 1 pour 1 · le 0 gagne pour la maison')}</span>
        <button className="btn-s" onClick={() => useGame.setState({ venue: 'casino' })} disabled={spinning}>{tr('retour au casino')}</button>
      </div>
      <div className="bj__row bj__bets">
        <span className="bj__who">{tr('pari')}</span>
        {kinds.map(k => (
          <button key={k} className={'bj__chip' + (bet.kind === k ? ' bj__chip--on' : '')} onClick={() => setBet(k === 'plein' ? { kind: k, n: num } : { kind: k })} disabled={spinning}>
            {LABEL[k]}
          </button>
        ))}
        {bet.kind === 'plein' && (
          <input
            className="rl__num" type="number" min={0} max={36} value={num} disabled={spinning}
            onChange={e => { const v = Math.max(0, Math.min(36, Math.floor(Number(e.target.value) || 0))); setNum(v); setBet({ kind: 'plein', n: v }) }}
            aria-label={tr('numéro joué')}
          />
        )}
      </div>
      {chips}
      {last && (
        <div className="rl__result">
          <span className={'rl__ball ' + (last.n === 0 ? 'rl__ball--zero' : GREYS.has(last.n) ? 'rl__ball--gris' : 'rl__ball--noir')}>{last.n}</span>
          {last.text}
        </div>
      )}
      <div className="bj__row">
        <button className="quiz__btn" onClick={spin} disabled={spinning || galets < amount}>
          {spinning ? tr('la bille tourne…') : tr('lancer · {0} galets', fmt(amount))}
        </button>
      </div>
    </div>
  )
}

// ——— Chō-han : deux dés secoués dans un gobelet. Chō = somme paire, han = impaire.
// Comme au Japon, la maison prend 5 % des gains.
const FACES = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅']

export function ChoHan() {
  const venue = useGame(s => s.venue)
  const { amount, chips, galets } = useBets()
  const [call, setCall] = useState<'cho' | 'han'>('cho')
  const [rolling, setRolling] = useState(false)
  const [last, setLast] = useState<{ a: number; b: number; text: string } | null>(null)
  if (venue !== 'chohan') return null

  const play = () => {
    if (rolling || !take(amount)) return
    const a = 1 + Math.floor(Math.random() * 6), b = 1 + Math.floor(Math.random() * 6)
    setRolling(true)
    setLast(null)
    gameBus.roll?.(a, b)
    sound.plop(20)
    window.setTimeout(() => {
      const even = (a + b) % 2 === 0
      const ok = (call === 'cho') === even
      const gain = Math.floor(amount * 0.95)
      if (ok) { pay(amount + gain); sound.success() } else sound.nope()
      setLast({ a, b, text: `${a + b}, ${even ? tr('chō (pair)') : tr('han (impair)')} : ${ok ? tr('gagné, +{0} galets', fmt(gain)) : tr('perdu, {0} galets', fmt(amount))}.` })
      setRolling(false)
    }, 1900)
  }

  return (
    <div className="bj" role="dialog" aria-label={tr('Chō-han')}>
      <div className="bj__head">
        <b>{tr('丁半 · chō-han')}</b>
        <span className="bj__rules">{tr('pair ou impair · la maison prend 5 % des gains')}</span>
        <button className="btn-s" onClick={() => useGame.setState({ venue: 'casino' })} disabled={rolling}>{tr('retour au casino')}</button>
      </div>
      <div className="bj__row bj__bets">
        <span className="bj__who">{tr('annonce')}</span>
        <button className={'bj__chip' + (call === 'cho' ? ' bj__chip--on' : '')} onClick={() => setCall('cho')} disabled={rolling}>{tr('chō · pair')}</button>
        <button className={'bj__chip' + (call === 'han' ? ' bj__chip--on' : '')} onClick={() => setCall('han')} disabled={rolling}>{tr('han · impair')}</button>
      </div>
      {chips}
      {last && (
        <div className="rl__result">
          <span className="ch__dice" aria-hidden>{FACES[last.a]}{FACES[last.b]}</span>
          {last.text}
        </div>
      )}
      <div className="bj__row">
        <button className="quiz__btn" onClick={play} disabled={rolling || galets < amount}>
          {rolling ? tr('le gobelet tremble…') : tr('jouer · {0} galets', fmt(amount))}
        </button>
      </div>
    </div>
  )
}
