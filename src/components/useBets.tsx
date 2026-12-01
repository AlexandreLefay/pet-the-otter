import { useState } from 'react'
import { useGame } from '../game/store'
import { fmt } from '../game/format'
import { betChoices } from '../game/casino'
import { tr } from '../i18n'

/** Les jetons de mise (1 %, 5 %, 10 % ou 25 % de la réserve) et la mise choisie. */
export function useBets() {
  const galets = useGame(s => s.galets)
  const [pick, setPick] = useState(1)
  const choices = betChoices(galets)
  const amount = choices[pick]
  const chips = (
    <div className="bj__row bj__bets">
      <span className="bj__who">{tr('mise')}</span>
      {choices.map((c, i) => (
        <button key={i} className={'bj__chip' + (pick === i ? ' bj__chip--on' : '')} onClick={() => setPick(i)} disabled={galets < c}>
          {fmt(c)}
        </button>
      ))}
    </div>
  )
  return { amount, chips, galets }
}
