import { useEffect, useState, useSyncExternalStore } from 'react'
import { cineUi, type CineKind } from '../game/cineBus'
import { fmt } from '../game/format'
import { useGame } from '../game/store'
import { LogoMark } from './Boil'
import { Bubbles } from './Bubbles'
import { usePseudo } from './useTop'

// ——— Ce qui s'écrit par-dessus les animations d'histoire : bandes noires, bulles, titre,
// chapitre suivant, générique, et le bouton pour passer.

export function Cinema() {
  const kind = useGame(s => s.cine)
  if (!kind) return null
  return <CineOverlay key={kind} kind={kind} />
}

function CineOverlay({ kind }: { kind: CineKind }) {
  const ui = useSyncExternalStore(cineUi.subscribe, cineUi.get)
  const skip = () => window.dispatchEvent(new Event('loutre-passer'))
  // le bouton n'arrive qu'après un instant : on ne passe pas par accident
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(() => setReady(true), 1500)
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') skip() }
    window.addEventListener('keydown', onKey)
    return () => { window.clearTimeout(id); window.removeEventListener('keydown', onKey) }
  }, [])
  return (
    <div className={'cine' + (ui.dark ? ' cine--dark' : '')} role="dialog" aria-label={{ intro: 'Animation d’arrivée', boss: 'L’arrivée du Percepteur', revolution: 'La révolution des loutres', outro: 'Animation de fin' }[kind]}>
      {ui.tone && <div className="cine__tone" />}
      {ui.lines && <div className="cine__lines"><i /></div>}
      <Bubbles list={ui.bubbles} />
      {ui.card === 'title' && (
        <div className="cine__title">
          <b><span>PET THE OTTER.</span></b>
          <small>chapitre 1 · la flaque</small>
        </div>
      )}
      {ui.card === 'next' && <div className="cine__next"><b>chapitre 2</b><span>le ciel</span></div>}
      {ui.card === 'credits' && <Credits />}
      {ready && <button className="cine__skip" onClick={skip}>passer ›</button>}
    </div>
  )
}

/** Le générique : la partie du joueur, et la distribution. */
function Credits() {
  const name = usePseudo()
  const s = useGame.getState()
  const n = (id: string) => s.owned[id] || 0
  const otters = 1 + n('bebe') + n('jumeau') + n('amie') + n('cousin') + n('grandmere') + n('sainte') + n('sucree') + 3 * n('voisins')
  const rows: [string, string][] = [
    ['caresses', fmt(s.caresses)],
    ['grandes marées', fmt(s.marees)],
    ['loutres réunies', fmt(otters)],
    ['galets ramassés', fmt(s.stats.allGalets)],
    ['objets achetés', fmt(s.stats.buys)],
    ['vague record à l’arène', fmt(s.stats.bestWave)],
  ]
  const cast: [string, string][] = [
    ['la loutre', 'elle-même'],
    ['le rocher', 'dans son propre rôle'],
    ['le Grand Percepteur', 'un héron de métier'],
    ['la veste', 'retrouvée sur place'],
    ['le public', 'les mêmes loutres, en plusieurs fois'],
    ['l’étoile', '…'],
  ]
  return (
    <div className="credits">
      <div className="credits__roll">
        <LogoMark size={84} />
        <h2>{name || 'Toi'}</h2>
        <p>a fini le chapitre 1</p>
        <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <h3>avec</h3>
        <dl className="credits__cast">{cast.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <p>Aucun galet n’a été blessé.<br />Quelques-uns ont été brûlés, mais ils étaient d’accord.</p>
        <h2 className="credits__end">à suivre</h2>
      </div>
    </div>
  )
}
