import { useEffect } from 'react'
import { useGame } from '../game/store'
import type { FlightInput } from '../scene/flight'
import { gameBus } from './casinoBus'

// ——— Le tableau de bord du biplan : rappel des commandes, bouton pour atterrir, et des
// boutons à maintenir sur écran tactile (le clavier est lu directement par la scène).

const land = () => useGame.setState({ venue: 'none' })

function Hold({ k, label, title }: { k: keyof FlightInput; label: string; title: string }) {
  const set = (v: boolean) => gameBus.fly?.({ [k]: v })
  return (
    <button className="fly__btn" aria-label={title} title={title}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); set(true) }}
      onPointerUp={() => set(false)} onPointerCancel={() => set(false)} onContextMenu={e => e.preventDefault()}>
      {label}
    </button>
  )
}

export function FlightHud() {
  const flying = useGame(s => s.venue === 'avion')
  // Échap : on rend les commandes
  useEffect(() => {
    if (!flying) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') land() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [flying])
  if (!flying) return null
  return (
    <>
      <div className="fly__help">
        <b>aux commandes du biplan</b>
        <span>← → tourner · ↑ ↓ monter, descendre · Maj accélérer · Échap atterrir</span>
      </div>
      <button className="quiz__btn fly__land" onClick={land}>rendre les commandes</button>
      <div className="fly__pad" aria-label="Commandes de vol">
        <Hold k="up" label="▲" title="monter" />
        <div className="fly__row">
          <Hold k="left" label="◀" title="tourner à gauche" />
          <Hold k="boost" label="»" title="accélérer" />
          <Hold k="right" label="▶" title="tourner à droite" />
        </div>
        <Hold k="down" label="▼" title="descendre" />
      </div>
    </>
  )
}
