import { useEffect, useMemo, useState } from 'react'
import { watchNews, watchNotice, type Notice } from '../game/admin'
import { firebaseEnabled } from '../game/firebase'
import { NEWS } from '../game/news'
import { locale, tr } from '../i18n'
import { BellIcon, CloseIcon } from './Icons'

const SEEN = 'loutre-cloche'
const seen = () => { try { return Number(localStorage.getItem(SEEN)) || 0 } catch { return 0 } }
/** les messages effacés par ce joueur : masqués chez lui seulement */
const HIDDEN = 'loutre-cloche-masques'
const hiddenList = (): string[] => { try { const v = JSON.parse(localStorage.getItem(HIDDEN) ?? '[]'); return Array.isArray(v) ? v.map(String) : [] } catch { return [] } }
/** au-delà, une nouveauté ne compte plus comme « non lue » pour un nouveau joueur */
const FRESH_MS = 14 * 864e5

interface Entry { id: string; text: string; t: number; from: 'team' | 'game' }
const keyOf = (e: Entry) => `${e.from}:${e.id}`

/** La cloche : les nouveautés du jeu et les messages de l'administrateur, à relire quand on veut. */
export function Bell() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<(Notice & { id: string })[]>([])
  const [last, setLast] = useState(seen)
  // ce qui était nouveau à l'ouverture reste marqué tant que la cloche est ouverte
  const [since, setSince] = useState(last)
  const [now] = useState(() => Date.now())
  const [hidden, setHidden] = useState(hiddenList)
  // l'annonce en cours, au cas où elle ne serait pas (encore) rangée dans /news
  const [notice, setNotice] = useState<Notice | null>(null)
  useEffect(() => {
    if (!firebaseEnabled()) return
    const stops = [watchNews(setMessages), watchNotice(setNotice)]
    return () => stops.forEach(stop => stop())
  }, [])

  const list = useMemo<Entry[]>(() => [
    ...messages.map(m => ({ ...m, from: 'team' as const })),
    ...(notice && !messages.some(m => m.text === notice.text) ? [{ id: `annonce-${notice.t}`, ...notice, from: 'team' as const }] : []),
    ...NEWS.map(n => ({ ...n, from: 'game' as const })),
  ].filter(e => !hidden.includes(keyOf(e))).sort((a, b) => b.t - a.t), [messages, notice, hidden])
  const hide = (keys: string[]) => {
    // on ne garde que les clés encore utiles, pour que la liste ne grossisse pas sans fin
    const next = [...hidden, ...keys].slice(-200)
    try { localStorage.setItem(HIDDEN, JSON.stringify(next)) } catch { /* navigation privée */ }
    setHidden(next)
  }
  const fresh = (e: Entry, after: number) => e.t > after && now - e.t < FRESH_MS
  const unread = open ? 0 : list.filter(e => fresh(e, last)).length
  const isNew = (e: Entry) => fresh(e, since)

  const toggle = () => {
    if (!open) {
      // ouverte : tout est lu ; le badge disparaît, le surlignage reste jusqu'à la prochaine fois
      const t = Math.max(Date.now(), ...list.map(e => e.t))
      try { localStorage.setItem(SEEN, String(t)) } catch { /* navigation privée */ }
      setSince(last)
      setLast(t)
    }
    setOpen(!open)
  }

  return (
    <>
      <button className={'btn-s bell' + (unread ? ' bell--new' : '')} onClick={toggle} aria-expanded={open}
        title={tr('Nouveautés et messages')} aria-label={unread ? tr('Nouveautés et messages, {0} non lus', unread) : tr('Nouveautés et messages')}>
        <BellIcon />
        {unread > 0 && <span className="bell__count">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="bell__panel" role="dialog" aria-label={tr('Nouveautés et messages')}>
          <div className="debug__head">
            <b>{tr('Nouveautés')}</b>
            <span className="bell__tools">
              {list.length > 0 && <button className="btn-s" onClick={() => hide(list.map(keyOf))}>{tr('tout effacer')}</button>}
              <button className="btn-s" onClick={toggle}>{tr('fermer')}</button>
            </span>
          </div>
          <ul className="bell__list">
            {list.map(e => (
              <li key={e.from + e.id} className={'bell__item' + (isNew(e) ? ' bell__item--new' : '')}>
                <div className="bell__meta">
                  <span className={'bell__tag' + (e.from === 'team' ? ' bell__tag--team' : '')}>{e.from === 'team' ? tr('message') : tr('mise à jour')}</span>
                  <span>{new Date(e.t).toLocaleDateString(locale, { day: 'numeric', month: 'long' })}</span>
                  <button className="bell__del" onClick={() => hide([keyOf(e)])} title={tr('effacer')} aria-label={tr('effacer ce message')}><CloseIcon /></button>
                </div>
                <div className="bell__text">{e.text}</div>
              </li>
            ))}
          </ul>
          {list.length === 0 && <p className="bell__empty">{tr('Rien pour l’instant. La loutre te préviendra.')}</p>}
        </div>
      )}
    </>
  )
}
