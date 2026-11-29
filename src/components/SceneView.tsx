import { useEffect, useRef } from 'react'
import { createOtterScene } from '../scene/otterScene'
import { useGame } from '../game/store'
import { hideBoot } from '../boot'
import { gameBus } from './casinoBus'

export function SceneView() {
  const ref = useRef<HTMLDivElement>(null)
  const scene = useRef<ReturnType<typeof createOtterScene> | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const s = createOtterScene(el, {
      onPet: (x, y) => useGame.getState().pet(x, y),
      onReady: hideBoot,
      // clic sur le casino, puis sur une de ses tables : la scène zoome, le panneau s'ouvre
      // l'arène ouvre un combat (vagues d'ennemis)
      onVenue: v => (v === 'arene' ? useGame.getState().openBattle('arena') : useGame.setState({ venue: v })),
    })
    scene.current = s
    // la scène affiche ce qui a été acheté
    s.sync(useGame.getState().owned)
    const unsub = useGame.subscribe((st, prev) => {
      // la grande marée : la vague part avant tout, et s'arrête quand elle s'est retirée
      if (st.tiding !== prev.tiding) s.setTide(st.tiding)
      if (st.owned !== prev.owned) s.sync(st.owned)
      if (st.venue !== prev.venue) s.setVenue(st.venue)
      if (st.tableCards !== prev.tableCards) s.setCards(st.tableCards.dealer, st.tableCards.player)
      if (st.battleStage !== prev.battleStage) s.setBattle(st.battleStage)
    })
    // les jeux du casino animent la scène (roulette, dés)
    gameBus.spin = n => s.spinRoulette(n)
    gameBus.roll = (a, b) => s.rollDice(a, b)
    gameBus.fly = input => s.setFlightInput(input)
    // Q / E (ou A / E sur clavier AZERTY) : tourner la vue
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT') || e.ctrlKey || e.metaKey || e.altKey) return
      // aux commandes du biplan, ces touches servent à piloter
      if (useGame.getState().venue === 'avion') return
      const k = e.key.toLowerCase()
      if (k === 'q' || k === 'a') s.rotate(-1)
      else if (k === 'e') s.rotate(1)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      gameBus.spin = gameBus.roll = gameBus.fly = undefined
      unsub()
      s.dispose()
      scene.current = null
    }
  }, [])
  return (
    <>
      <div ref={ref} className="scene" />
      <div className="rotate" aria-label="Tourner le plateau">
        <button className="rotate__btn" onClick={() => scene.current?.rotate(-1)} title="tourner à gauche (Q)">⟲</button>
        <button className="rotate__btn" onClick={() => scene.current?.rotate(1)} title="tourner à droite (E)">⟳</button>
      </div>
    </>
  )
}
