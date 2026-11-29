import { useEffect } from 'react'
import { ambience } from '../game/ambience'
import { useGame } from '../game/store'
import type { FlightInput } from '../scene/flight'
import { gameBus } from './casinoBus'

// ——— Le tableau de bord du biplan : rappel des commandes, bouton pour atterrir, et des
// boutons à maintenir sur écran tactile (le clavier est lu directement par la scène).

const land = () => useGame.setState({ venue: 'none' })

function Hold({ k, label, title }: { k: keyof FlightInput; label: string; title: string }) {
  const set = (v: boolean) => {
    gameBus.fly?.({ [k]: v })
    if (k === 'boost') ambience.engine(true, v)
  }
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
  // Échap : on rend les commandes ; le moteur ronronne pendant le vol (plus fort avec Maj)
  useEffect(() => {
    if (!flying) return
    // en vol seulement : l'ambiance du plateau et le moteur
    ambience.start()
    ambience.engine(true)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') land()
      if (e.key === 'Shift') ambience.engine(true, e.type === 'keydown')
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKey)
      ambience.stop()
    }
  }, [flying])
  if (!flying) return null
  return (
    <>
      {/* le viseur : le biplan tourne vers le pointeur, d'autant plus qu'il en est loin */}
      <div className="fly__aim" aria-hidden />
      <div className="fly__help">
        <b>aux commandes du biplan</b>
        <span>clic maintenu : le biplan suit la souris · ← → ↑ ↓ (ou ZQSD) · Maj accélérer · Échap atterrir</span>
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
