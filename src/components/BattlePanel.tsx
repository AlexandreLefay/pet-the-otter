import { lazy, Suspense } from 'react'
import { battleBus } from '../game/battleBus'
import { useGame } from '../game/store'

// Le combat n'arrive qu'au premier combat : son interface, et sa scène (déjà préchargée en général).
const BattleView = lazy(async () => {
  const [m] = await Promise.all([import('./Battle'), battleBus.prepare?.()])
  return { default: m.BattleView }
})

export function BattlePanel() {
  const battle = useGame(s => s.battle)
  if (!battle) return null
  return <Suspense fallback={null}><BattleView key={battle.mode} mode={battle.mode} /></Suspense>
}
