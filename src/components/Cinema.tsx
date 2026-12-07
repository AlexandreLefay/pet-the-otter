import { useEffect, useState, useSyncExternalStore } from 'react'
import { cineUi, type CineKind } from '../game/cineBus'
import { fmt } from '../game/format'
import { useGame } from '../game/store'
import { LogoMark } from './Boil'
import { Bubbles } from './Bubbles'
import { SoundToggle } from './Hud'
import { LangToggle } from './LangToggle'
import { usePseudo } from './useTop'
import { tr } from '../i18n'

// ——— Ce qui s'écrit par-dessus les animations d'histoire : bandes noires, bulles, titre,
// chapitre suivant, générique, et le bouton pour passer.

const skip = () => window.dispatchEvent(new Event('loutre-passer'))

export function Cinema() {
  const kind = useGame(s => s.cine)
  if (!kind) return null
  return <CineOverlay key={kind} kind={kind} />
}

function CineOverlay({ kind }: { kind: CineKind }) {
  const ui = useSyncExternalStore(cineUi.subscribe, cineUi.get)
  // le bouton n'arrive qu'après un instant : on ne passe pas par accident
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(() => setReady(true), 1500)
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') skip() }
    window.addEventListener('keydown', onKey)
    return () => { window.clearTimeout(id); window.removeEventListener('keydown', onKey) }
  }, [])
  return (
    <div className={'cine' + (ui.dark ? ' cine--dark' : '')} role="dialog" aria-label={{ intro: tr('Animation d’arrivée'), engineer: tr('L’arrivée de l’ingénieur'), boss: tr('L’arrivée du Percepteur'), revolution: tr('La révolution des loutres'), outro: tr('Animation de fin') }[kind]}>
      {ui.tone && <div className="cine__tone" />}
      {ui.lines && <div className="cine__lines"><i /></div>}
      {ui.fade > 0 && <div className="cine__fade" style={{ opacity: ui.fade }} />}
      <Bubbles list={ui.bubbles} />
      {ui.card === 'title' && (
        <div className="cine__title">
          <b><span>PET THE OTTER.</span></b>
          <small>{tr('chapitre 1 · la flaque')}</small>
        </div>
      )}
      {ui.card === 'next' && <div className="cine__next"><b>{tr('chapitre 2')}</b><span>{tr('le ciel')}</span></div>}
      {ui.card === 'credits' && <Credits />}
      {ready && kind === 'intro' && <div className="cine__lang"><LangToggle /></div>}
      {ready && <div className="cine__sound"><SoundToggle /></div>}
      {ready && <button className="cine__skip" onClick={skip}>{tr('passer ›')}</button>}
    </div>
  )
}

/** Le générique : la partie du joueur, et la distribution. */
function Credits() {
  const name = usePseudo()
  const s = useGame.getState()
  const n = (id: string) => s.owned[id] || 0
  const otters = 1 + n('bebe') + n('jumeau') + n('amie') + n('cousin') + n('grandmere') + n('sainte') + n('sucree') + n('drag') + 3 * n('voisins')
  const rows: [string, string][] = [
    [tr('caresses'), fmt(s.caresses)],
    [tr('grandes marées'), fmt(s.marees)],
    [tr('loutres réunies'), fmt(otters)],
    [tr('galets ramassés'), fmt(s.stats.allGalets)],
    [tr('objets achetés'), fmt(s.stats.buys)],
    [tr('vague record à l’arène'), fmt(s.stats.bestWave)],
  ]
  const cast: [string, string][] = [
    [tr('la loutre'), tr('elle-même')],
    [tr('le rocher'), tr('dans son propre rôle')],
    [tr('le Grand Percepteur'), tr('un héron de métier')],
    [tr('la veste'), tr('retrouvée sur place')],
    [tr('le public'), tr('les mêmes loutres, en plusieurs fois')],
    [tr('l’étoile'), '…'],
  ]
  return (
    <div className="credits">
      <div className="credits__roll">
        <LogoMark size={84} />
        <h2>{name || tr('Toi')}</h2>
        <p>{tr('a fini le chapitre 1')}</p>
        <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <h3>{tr('avec')}</h3>
        <dl className="credits__cast">{cast.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <p>{tr('Aucun galet n’a été blessé.')}<br />{tr('Quelques-uns ont été brûlés, mais ils étaient d’accord.')}</p>
        <h2 className="credits__end">{tr('à suivre')}</h2>
      </div>
    </div>
  )
}
