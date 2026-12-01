import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { watchNotice, type Notice } from '../game/admin'
import { firebaseEnabled } from '../game/firebase'
import { tr } from '../i18n'

const AdminPanel = lazy(() => import('./AdminPanel'))

/** La porte du panel admin : l'adresse avec ?admin, ou le bouton du menu de test. */
export function Admin() {
  const [open, setOpen] = useState(() => new URLSearchParams(location.search).has('admin'))
  useEffect(() => {
    const show = () => setOpen(true)
    window.addEventListener('loutre-admin', show)
    return () => window.removeEventListener('loutre-admin', show)
  }, [])
  const close = useCallback(() => setOpen(false), [])
  if (!open) return null
  return <Suspense fallback={null}><AdminPanel onClose={close} /></Suspense>
}

const SEEN = 'loutre-annonce'
const seen = () => { try { return Number(localStorage.getItem(SEEN)) || 0 } catch { return 0 } }

/** L'annonce de l'administrateur, une fois par joueur. */
export function NoticeBar() {
  const [notice, setNotice] = useState<Notice | null>(null)
  const [closed, setClosed] = useState(seen)
  useEffect(() => {
    if (!firebaseEnabled()) return
    const stop = watchNotice(setNotice)
    // en développement, pour les essais
    const demo = (e: Event) => setNotice({ text: String((e as CustomEvent).detail), t: Date.now() })
    if (import.meta.env.DEV) window.addEventListener('loutre-annonce-essai', demo)
    return () => {
      stop()
      window.removeEventListener('loutre-annonce-essai', demo)
    }
  }, [])
  if (!notice || notice.t <= closed) return null
  const close = () => {
    try { localStorage.setItem(SEEN, String(notice.t)) } catch { /* navigation privée */ }
    setClosed(notice.t)
  }
  return (
    <div className="notice" role="status">
      <span>{notice.text}</span>
      <button className="btn-s" onClick={close}>{tr('compris')}</button>
    </div>
  )
}
