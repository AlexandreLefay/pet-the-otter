import { useEffect, useState } from 'react'
import { useGame } from '../game/store'
import { battleBus } from '../game/battleBus'
import { resetGuide } from './guideSteps'
import { endTrial, inTrial, startTrial } from '../game/trial'
import { ACHIEVEMENTS, STORY, UPGRADES } from '../game/data'
import { capacity } from '../game/prestige'
import { fmt } from '../game/format'
import { getAdminCode, removePlayer, watchTop, type Entry } from '../game/leaderboard'

/** appui à trois doigts : durée, et mouvement toléré (px) */
const HOLD_MS = 700
const HOLD_SLACK = 40

/**
 * Menu de triche pour tester le jeu.
 * Ouverture : touche ² (ou `), Ctrl+Maj+D, ou l'adresse avec ?debug (ex. …/pet-the-otter/?debug).
 * Sur téléphone : trois doigts posés sans bouger (le même geste le referme).
 */
export function DebugMenu() {
  const [open, setOpen] = useState(() => new URLSearchParams(location.search).has('debug'))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Ctrl+Maj+D, ou Cmd+Maj+D sur Mac (par la position de la touche : marche en AZERTY comme en QWERTY)
      const combo = (e.ctrlKey || e.metaKey) && e.shiftKey && (e.code === 'KeyD' || e.key.toLowerCase() === 'd')
      // la touche sous Échap : ² sur PC, @ ou § sur Mac ; jamais pendant qu'on écrit
      const typing = e.target instanceof HTMLElement && e.target.matches('input, textarea, [contenteditable]')
      const corner = !typing && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === '²' || e.key === '`' || e.key === '§' || e.code === 'Backquote' || e.code === 'IntlBackslash')
      if (combo || corner) {
        e.preventDefault()
        setOpen(o => !o)
      }
    }
    // trois doigts maintenus : on annule si l'un d'eux bouge, se lève, ou si un quatrième arrive
    let timer = 0
    let from: { id: number; x: number; y: number }[] = []
    const cancel = () => { window.clearTimeout(timer); timer = 0 }
    const onTouchStart = (e: TouchEvent) => {
      cancel()
      if (e.touches.length !== 3) return
      if (e.cancelable) e.preventDefault() // ni zoom ni défilement
      from = [...e.touches].map(t => ({ id: t.identifier, x: t.clientX, y: t.clientY }))
      timer = window.setTimeout(() => {
        timer = 0
        navigator.vibrate?.(30)
        setOpen(o => !o)
      }, HOLD_MS)
    }
    const onTouchMove = (e: TouchEvent) => {
      if (!timer) return
      if (e.cancelable) e.preventDefault()
      const moved = [...e.touches].some(t => {
        const s = from.find(f => f.id === t.identifier)
        return !s || Math.hypot(t.clientX - s.x, t.clientY - s.y) > HOLD_SLACK
      })
      if (moved) cancel()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('touchstart', onTouchStart, { passive: false })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', cancel)
    window.addEventListener('touchcancel', cancel)
    return () => {
      cancel()
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', cancel)
      window.removeEventListener('touchcancel', cancel)
    }
  }, [])

  const galets = useGame(s => s.galets)
  const cap = useGame(s => capacity(s))
  const perles = useGame(s => s.perles)
  const marees = useGame(s => s.marees)
  const fighting = useGame(s => !!s.battle)
  if (!open) return null

  const trial = inTrial()
  const set = useGame.setState
  const get = useGame.getState
  // les galets donnés comptent aussi comme « gagnés » (pour les perles et l'histoire)
  const give = (n: number) => set(s => ({ galets: s.galets + n, totalGalets: s.totalGalets + n }))
  const buyAll = () => {
    const owned = { ...get().owned }
    UPGRADES.forEach(u => { owned[u.id] = Math.max(owned[u.id] || 0, u.max ?? 1) })
    set({ owned })
  }
  const addFamily = () => set(s => ({ owned: { ...s.owned, bebe: 1, amie: (s.owned.amie || 0) + 1 } }))

  return (
    <div className="debug" role="dialog" aria-label="Menu debug">
      <div className="debug__head">
        <b>DEBUG</b>
        <button className="btn-s" onClick={() => setOpen(false)}>fermer</button>
      </div>
      <div className="debug__info">
        {fmt(galets)} / {fmt(cap)} galets · {perles} perles · {marees} marées
      </div>

      <div className="debug__label">galets</div>
      <div className="debug__row">
        {[1e3, 1e5, 1e6, 1e8, 1e9].map(n => (
          <button key={n} className="debug__btn" onClick={() => give(n)}>+{fmt(n)}</button>
        ))}
        <button className="debug__btn" onClick={() => give(Math.max(0, cap - get().galets))}>remplir</button>
        <button className="debug__btn" onClick={() => set({ galets: 0 })}>vider</button>
      </div>

      <div className="debug__label">prestige</div>
      <div className="debug__row">
        <button className="debug__btn" onClick={() => set(s => ({ perles: s.perles + 10 }))}>+10 perles</button>
        <button className="debug__btn" onClick={() => set(s => ({ perles: s.perles + 100 }))}>+100 perles</button>
        <button className="debug__btn" onClick={() => set(s => ({ marees: s.marees + 1 }))}>+1 marée</button>
        <button className="debug__btn" onClick={() => { give(Math.max(0, 1e6 - get().totalGalets)); get().tide() }}>déclencher la marée</button>
      </div>

      <div className="debug__label">contenu</div>
      <div className="debug__row">
        <button className="debug__btn" onClick={buyAll}>un de chaque achat</button>
        <button className="debug__btn" onClick={addFamily}>+1 loutre</button>
        <button className="debug__btn" onClick={() => set({ humeur: 100 })}>humeur max</button>
        <button className="debug__btn" onClick={() => set({ chapters: STORY.map(c => c.id) })}>toute l’histoire</button>
        <button className="debug__btn" onClick={() => set({ unlocked: ACHIEVEMENTS.map(a => a.id) })}>tous les succès</button>
        <button className="debug__btn" onClick={() => set({ ending: true })}>écran de fin</button>
        <button className="debug__btn" onClick={() => set(s => ({ owned: { ...s.owned, avion: Math.max(1, s.owned.avion || 0) }, venue: 'avion' }))}>piloter le biplan</button>
      </div>

      <div className="debug__label">combat</div>
      <div className="debug__row">
        <button className="debug__btn" onClick={() => get().openBattle('arena')}>combat d’arène</button>
        <button className="debug__btn" onClick={() => get().openBattle('finale')}>combat final</button>
        <button className="debug__btn" disabled={!fighting} onClick={() => battleBus.cheat?.('fever')}>remplir les jauges d’appel</button>
        <button className="debug__btn" disabled={!fighting} onClick={() => battleBus.cheat?.('heal')}>soigner l’équipe</button>
        <button className="debug__btn" disabled={!fighting} onClick={() => battleBus.cheat?.('weaken')}>ennemis presque K.-O.</button>
      </div>

      <div className="debug__label">arrivée dans le jeu</div>
      <div className="debug__row">
        <button className="debug__btn" onClick={() => { setOpen(false); get().playCine('intro') }}>voir l’arrivée</button>
        <button className="debug__btn" onClick={() => { setOpen(false); window.dispatchEvent(new Event('loutre-copie')) }}>rappel de sauvegarde</button>
        <button className="debug__btn" onClick={() => { setOpen(false); get().playCine('engineer') }}>voir l’ingénieur</button>
        <button className="debug__btn" onClick={() => { setOpen(false); get().playCine('boss') }}>voir le Percepteur</button>
        <button className="debug__btn" onClick={() => { setOpen(false); get().playCine('revolution') }}>voir la révolution</button>
        <button className="debug__btn" onClick={() => { setOpen(false); get().playCine('outro') }}>voir la fin</button>
        <button className="debug__btn" onClick={() => { resetGuide(); setOpen(false) }}>rejouer la prise en main</button>
        <button className="debug__btn" onClick={() => location.reload()}>recharger la page</button>
        <button className="debug__btn" onClick={() => { if (!startTrial()) get().notify('Impossible de mettre ta partie de côté : rien n’a été effacé.') }}>{trial ? 'première visite, encore' : 'comme une première visite'}</button>
        {trial && <button className="debug__btn debug__btn--on" onClick={endTrial}>reprendre ma vraie partie</button>}
      </div>
      <div className="debug__hint">{trial ? 'Essai en cours : ta vraie partie est de côté, rien n’est envoyé au classement.' : 'Ta partie est mise de côté : tu pourras la reprendre ici.'}</div>

      <div className="debug__label">partie</div>
      <div className="debug__row">
        <button className="debug__btn" onClick={() => set({ owned: {} })}>retirer les achats</button>
        <button className="debug__btn debug__btn--danger" onClick={() => get().reset()}>tout effacer</button>
      </div>
      <AdminBoard />
      <div className="debug__row"><button className="debug__btn" onClick={() => { setOpen(false); window.dispatchEvent(new Event('loutre-admin')) }}>ouvrir le panel admin</button></div>
      <div className="debug__hint">² ou Ctrl+Maj+D pour fermer (téléphone : trois doigts)</div>
    </div>
  )
}

/**
 * Administration du classement : la liste des joueurs, et « retirer » avec le code secret
 * (rangé dans /adminKey de la console Firebase, voir docs/classement.md). Sans ce code, la
 * base refuse : le menu de test reste public sans danger.
 */
function AdminBoard() {
  const [list, setList] = useState<Entry[]>([])
  const [code, setCode] = useState(getAdminCode)
  const [msg, setMsg] = useState('')
  useEffect(() => watchTop(50, setList, () => setMsg('classement indisponible')), [])
  const remove = (e: Entry) => {
    if (!code) { setMsg('tape d’abord le code admin'); return }
    setMsg('')
    removePlayer(e.id, code).then(() => setMsg(`${e.name} retiré`), () => setMsg('refusé : mauvais code ?'))
  }
  return (
    <>
      <div className="debug__label">classement · admin</div>
      <input className="lb__input debug__input" type="password" value={code} placeholder="code admin" onChange={e => setCode(e.target.value)} aria-label="Code admin" />
      <div className="debug__list">
        {list.map(e => (
          <div key={e.id} className="debug__entry">
            <span>{e.name} · {fmt(e.score)}</span>
            <button className="btn-s" onClick={() => remove(e)}>retirer</button>
          </div>
        ))}
        {!list.length && !msg && <div className="debug__info">personne dans le classement</div>}
      </div>
      {msg && <div className="debug__info">{msg}</div>}
    </>
  )
}
