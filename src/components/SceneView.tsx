import { useEffect, useRef, useState } from 'react'
import { createOtterScene } from '../scene/otterScene'
import { battleBus } from '../game/battleBus'
import { justLeftBattle, useGame } from '../game/store'
import { hideBoot } from '../boot'
import { LogoMark } from './Boil'
import { gameBus } from './casinoBus'
import { tr } from '../i18n'

/** Hauteur de la barre du bas (mobile). */
const dockHeight = () => document.querySelector<HTMLElement>('.dock')?.offsetHeight ?? 0

export function SceneView() {
  const ref = useRef<HTMLDivElement>(null)
  const probe = useRef<HTMLDivElement>(null)
  const scene = useRef<ReturnType<typeof createOtterScene> | null>(null)
  // WebGL absent ou bloqué (pilote, réglage du navigateur…) : le jeu reste jouable sans la 3D
  const [flat, setFlat] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let s: ReturnType<typeof createOtterScene>
    try { s = createOtterScene(el, {
      onPet: (x, y) => useGame.getState().pet(x, y),
      onReady: hideBoot,
      // clic sur le casino, puis sur une de ses tables : la scène zoome, le panneau s'ouvre
      // l'arène ouvre un combat (vagues d'ennemis)
      onVenue: v => {
        if (justLeftBattle()) return
        if (v === 'arene') useGame.getState().openBattle('arena')
        else useGame.setState({ venue: v })
      },
    }) } catch (err) {
      console.warn('[scène] la 3D ne démarre pas, version dessinée à la place', err)
      hideBoot()
      if (useGame.getState().cine) useGame.getState().endCine()
      const id = window.setTimeout(() => setFlat(true), 0)
      return () => window.clearTimeout(id)
    }
    scene.current = s
    // la scène affiche ce qui a été acheté
    s.sync(useGame.getState().owned)
    // elle occupe tout l'écran, et se cadre dans la partie que l'interface laisse libre
    const side = probe.current
    const inset = (now = false) => s.inset(side?.offsetWidth ?? 0, side && useGame.getState().sheet ? side.offsetHeight : dockHeight(), now)
    inset(true)
    const onResize = () => inset(true)
    window.addEventListener('resize', onResize)
    const unsub = useGame.subscribe((st, prev) => {
      // la grande marée : la vague part avant tout, et s'arrête quand elle s'est retirée
      if (st.tiding !== prev.tiding) s.setTide(st.tiding)
      if (st.owned !== prev.owned) s.sync(st.owned)
      if (st.venue !== prev.venue) s.setVenue(st.venue)
      if (st.sheet !== prev.sheet) inset()
      if (st.cine !== prev.cine) { if (st.cine) playCine(); else s.cine(null) }
      if (st.tableCards !== prev.tableCards) s.setCards(st.tableCards.dealer, st.tableCards.player)
    })
    // les animations d'histoire : l'arrivée, la fin
    const playCine = () => { const k = useGame.getState().cine; s.cine(k, () => useGame.getState().endCine()) }
    if (useGame.getState().cine) playCine()
    const onSkip = () => s.skipCine()
    window.addEventListener('loutre-passer', onSkip)
    // les jeux du casino animent la scène (roulette, dés)
    battleBus.stage = s.battle
    battleBus.prepare = s.prepare
    battleBus.face = s.portrait
    gameBus.spin = n => s.spinRoulette(n)
    gameBus.roll = (a, b) => s.rollDice(a, b)
    gameBus.fly = input => s.setFlightInput(input)
    // Q / E (ou A / E sur clavier AZERTY) : tourner la vue
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT') || e.ctrlKey || e.metaKey || e.altKey) return
      // aux commandes du biplan ou en combat, ces touches servent à autre chose
      if (useGame.getState().venue === 'avion' || useGame.getState().battle) return
      const k = e.key.toLowerCase()
      if (k === 'q' || k === 'a') s.rotate(-1)
      else if (k === 'e') s.rotate(1)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('loutre-passer', onSkip)
      battleBus.stage = battleBus.prepare = battleBus.face = null
      gameBus.spin = gameBus.roll = gameBus.fly = undefined
      unsub()
      s.dispose()
      scene.current = null
    }
  }, [])
  return (
    <>
      <div ref={ref} className="scene" />
      <div ref={probe} className="probe" aria-hidden />
      {flat && <div className="flat">
        <button className="flat__otter" aria-label={tr('caresser la loutre')} onClick={e => useGame.getState().pet(e.clientX, e.clientY)}><LogoMark size={220} /></button>
        <div className="flat__note">{tr('La 3D n’est pas disponible dans ce navigateur (accélération matérielle coupée ?). La loutre se caresse quand même.')}</div>
      </div>}
      <div className="rotate" aria-label={tr('Tourner le plateau')}>
        <button className="rotate__btn" onClick={() => scene.current?.rotate(-1)} title={tr('tourner à gauche (Q)')}>⟲</button>
        <button className="rotate__btn" onClick={() => scene.current?.rotate(1)} title={tr('tourner à droite (E)')}>⟳</button>
      </div>
    </>
  )
}
