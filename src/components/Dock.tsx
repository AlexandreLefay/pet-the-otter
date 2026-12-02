import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { UPGRADES } from '../game/data'
import { fmt } from '../game/format'
import { TIDE_THRESHOLD } from '../game/prestige'
import { blocked, bonuses, cost, count, isSeen, maxed, tooEarly, useGame } from '../game/store'
import type { TabId } from './Panels'
import { tr } from '../i18n'

// ——— La navigation sur téléphone. La scène prend tout l'écran ; en bas, sous le pouce, une barre
// de boutons ouvre un tiroir. Tiroir fermé, les prochains achats s'offrent d'un toucher.

export type DockTab = TabId | 'plus'

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
)
const ICONS: Record<string, string> = {
  boutique: 'M4 9 L5.4 4 H18.6 L20 9 M4 9 a2.7 2.7 0 0 0 5.3 0 a2.7 2.7 0 0 0 5.4 0 a2.7 2.7 0 0 0 5.3 0 M5.4 12 V20 H18.6 V12 M10 20 V15 H14 V20',
  maree: 'M2 16 C5 16 6 8 12 6 C17 4.6 20.4 8 19 11.4 C18 13.6 15 13.4 15 11.4 M2 20 q2.5 -2 5 0 t5 0 t5 0 t5 0',
  histoire: 'M12 6 C9 4 6 4 3 5 V19 C6 18 9 18 12 20 C15 18 18 18 21 19 V5 C18 4 15 4 12 6 Z M12 6 V20',
  succes: 'M7 4 H17 V10 a5 5 0 0 1 -10 0 Z M7 6 H4 C4 9 5 11 7.4 11 M17 6 H20 C20 9 19 11 16.6 11 M12 15 V18 M8 20 H16 M9.5 18 H14.5',
  plus: 'M5 12 h0.01 M12 12 h0.01 M19 12 h0.01',
}
const MAIN: { id: DockTab; name: string }[] = [
  { id: 'boutique', name: tr('Boutique') }, { id: 'maree', name: tr('Marée') }, { id: 'histoire', name: tr('Histoire') }, { id: 'succes', name: tr('Succès') }, { id: 'plus', name: tr('Plus') },
]
const MORE: { id: TabId; name: string }[] = [{ id: 'carnet', name: tr('Carnet') }, { id: 'stats', name: tr('Stats') }, { id: 'classement', name: tr('Classement') }, { id: 'suggestions', name: tr('Suggestions') }]
const TITLES: Record<DockTab, string> = { boutique: tr('Boutique'), maree: tr('Marée'), histoire: tr('Histoire'), succes: tr('Succès'), carnet: tr('Carnet'), stats: tr('Stats'), classement: tr('Classement'), suggestions: tr('Suggestions'), plus: tr('Plus') }
/** durée de la glissade du tiroir (index.css) */
const SLIDE_MS = 280

export function Dock({ tab, onTab, panel, extras }: { tab: DockTab; onTab: (t: DockTab) => void; panel: ReactNode; extras: ReactNode }) {
  const open = useGame(s => s.sheet)
  const hidden = useGame(s => s.venue !== 'none' || s.tiding)
  const tideOpen = useGame(s => s.marees > 0 || s.perles > 0 || s.totalGalets >= TIDE_THRESHOLD)
  const setOpen = (v: boolean) => useGame.setState({ sheet: v })
  // le contenu n'existe que tiroir ouvert (ou en train de se fermer) : rien à recalculer sinon
  const [shown, setShown] = useState(open)
  useEffect(() => {
    const id = window.setTimeout(() => setShown(open), open ? 0 : SLIDE_MS)
    return () => window.clearTimeout(id)
  }, [open])
  useEffect(() => { if (hidden) useGame.setState({ sheet: false }) }, [hidden])

  // ——— tirer la poignée vers le bas ferme le tiroir
  const sheet = useRef<HTMLDivElement>(null)
  const drag = useRef<{ y: number; dy: number } | null>(null)
  const onDown = (e: React.PointerEvent) => {
    drag.current = { y: e.clientY, dy: 0 }
    e.currentTarget.setPointerCapture(e.pointerId)
    sheet.current?.classList.add('sheet--drag')
  }
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current || !sheet.current) return
    drag.current.dy = Math.max(0, e.clientY - drag.current.y)
    sheet.current.style.transform = `translate3d(0, ${drag.current.dy}px, 0)`
  }
  const onUp = () => {
    const dy = drag.current?.dy ?? 0
    drag.current = null
    sheet.current?.classList.remove('sheet--drag')
    if (sheet.current) sheet.current.style.transform = ''
    if (dy > 70) setOpen(false)
  }

  if (hidden) return null
  const go = (t: DockTab) => {
    // l'histoire s'ouvre en frise, pas dans le tiroir
    if (t === 'histoire') { setOpen(false); return onTab(t) }
    if (open && tab === t) return setOpen(false)
    onTab(t)
    setOpen(true)
  }
  const more = MORE.some(m => m.id === tab)
  return (
    <>
      {open && <button className="sheet-veil" aria-label={tr('fermer')} onClick={() => setOpen(false)} />}
      <div ref={sheet} className={'sheet' + (open ? ' sheet--open' : '')} role="dialog" aria-label={TITLES[tab]} aria-hidden={!open}>
        <div className="sheet__head" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <i className="sheet__grip" />
          {more && <button className="btn-s" onPointerDown={e => e.stopPropagation()} onClick={() => onTab('plus')}>{tr('‹ retour')}</button>}
          <b>{TITLES[tab]}</b>
          <button className="btn-s" onPointerDown={e => e.stopPropagation()} onClick={() => setOpen(false)}>{tr('fermer')}</button>
        </div>
        {shown && (tab === 'plus' ? (
          <div className="panel sheet__more">
            {MORE.map(m => <button key={m.id} className="quiz__btn" onClick={() => onTab(m.id)}>{m.name}</button>)}
            <div className="sheet__extras">{extras}</div>
          </div>
        ) : panel)}
      </div>
      {!open && <QuickBuy />}
      <nav className="dock">
        {MAIN.filter(t => t.id !== 'maree' || tideOpen).map(t => {
          const on = open && (tab === t.id || (t.id === 'plus' && more))
          return <button key={t.id} className={'dock__btn' + (on ? ' dock__btn--on' : '')} onClick={() => go(t.id)} aria-pressed={on}><Icon d={ICONS[t.id]} /><span>{t.name}</span></button>
        })}
      </nav>
    </>
  )
}

/** Les achats à portée, du plus cher au moins cher ; sinon, le prochain. */
const suggestions = (s: ReturnType<typeof useGame.getState>) => {
  const mult = bonuses(s).cost
  const list = UPGRADES.filter(u => isSeen(u, s) && !maxed(u, s.owned) && !blocked(u, s.owned) && !tooEarly(u, s.marees)).map(u => ({ id: u.id, c: cost(u, s.owned, mult) }))
  const can = list.filter(x => x.c <= s.galets).sort((a, b) => b.c - a.c).slice(0, 4)
  const next = list.filter(x => x.c > s.galets).sort((a, b) => a.c - b.c)[0]
  return [...can, ...(can.length < 4 && next ? [next] : [])].map(x => x.id)
}
function QuickBuy() {
  const ids = useGame(useShallow(suggestions))
  if (!ids.length) return null
  return <div className="quick" aria-label={tr('Achats rapides')}>{ids.map(id => <QuickItem key={id} id={id} />)}</div>
}
function QuickItem({ id }: { id: string }) {
  const u = UPGRADES.find(x => x.id === id)!
  const price = useGame(s => cost(u, s.owned, bonuses(s).cost))
  const can = useGame(s => s.galets >= price)
  const n = useGame(s => count(s.owned, id))
  const part = useGame(s => Math.round(Math.min(1, s.galets / price) * 50) / 50)
  const gain = u.desc.slice(u.desc.lastIndexOf(' · ') + 1).replace('· ', '')
  return (
    <button className="quick__item" disabled={!can} onClick={() => useGame.getState().buy(id, 1)} style={{ '--p': part } as React.CSSProperties}>
      <b>{u.name}{n > 0 && <i>{n}</i>}</b>
      <span>{gain}</span>
      <em>{fmt(price)} {tr('galets')}</em>
    </button>
  )
}
