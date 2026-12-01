import { useEffect, useRef, useState } from 'react'
import { backupAsked, backupDue, backupOff, canShare, copyCode, downloadCode, makeCode, shareCode } from '../game/backup'
import { useGame } from '../game/store'
import { tr } from '../i18n'

// ——— De temps en temps : « garde une copie de ta partie », avec le code à copier. Jamais pendant une
// animation, un combat, un jeu ou un choix.

export function BackupReminder() {
  const [open, setOpen] = useState(false)
  const busy = useGame(s => !!s.cine || !!s.battle || s.tiding || s.ending || !!s.pending || !!s.quiz || s.joined.length > 0 || s.bossCall === 'ask' || s.venue !== 'none' || s.sheet)
  useEffect(() => {
    // on regarde de temps en temps, sans jamais couper le joueur
    const id = window.setInterval(() => {
      const s = useGame.getState()
      const free = !(s.cine || s.battle || s.tiding || s.ending || s.pending || s.quiz || s.joined.length || s.bossCall === 'ask' || s.venue !== 'none' || s.sheet)
      if (free && !document.hidden && !document.querySelector('.welcome, .save-menu') && backupDue()) setOpen(true)
    }, 5000)
    const show = () => setOpen(true)
    window.addEventListener('loutre-copie', show)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('loutre-copie', show)
    }
  }, [])
  if (!open || busy) return null
  return <Card onClose={() => { backupAsked(); setOpen(false) }} />
}

function Card({ onClose }: { onClose: () => void }) {
  const [code] = useState(makeCode)
  const [done, setDone] = useState('')
  const [hint, setHint] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const copy = async () => {
    if (await copyCode(code)) { setHint(''); setDone(tr('Copié. Colle-le dans une note ou un mail.')); return }
    // presse-papiers bloqué : on sélectionne le code, il n'y a plus qu'à copier
    field.current?.select()
    setHint(tr('Copie automatique refusée : le code est sélectionné, copie-le à la main.'))
  }
  const share = async () => { if (await shareCode(code)) setDone(tr('Envoyé. Garde-le bien.')) }
  return (
    <div className="welcome backup" role="dialog" aria-modal aria-label={tr('Garder une copie de la partie')}>
      <div className="welcome__card">
        <div className="welcome__title">{tr('Et si la flaque s’évaporait ?')}</div>
        <p className="welcome__text">{tr('Ta partie n’existe que')} <b>{tr('dans ce navigateur')}</b>{tr('. Avec ce code, tu la reprends dans un autre navigateur ou sur un autre appareil : menu «\u00a0sauvegarde\u00a0», «\u00a0charger un code\u00a0».')}</p>
        <textarea ref={field} className="save-menu__code backup__code" readOnly value={code} rows={3} aria-label={tr('Code de sauvegarde')} onFocus={e => e.target.select()} />
        {done && <div className="backup__done" role="status">✓ {done}</div>}
        {hint && <div className="backup__done" role="status">{hint}</div>}
        <button className="quiz__btn welcome__go" onClick={done ? onClose : () => void copy()}>{done ? tr('retour à la flaque') : tr('copier le code')}</button>
        <div className="backup__row">
          {canShare() && <button className="btn-s" onClick={() => void share()}>{tr('envoyer')}</button>}
          <button className="btn-s" onClick={() => { downloadCode(code); setDone(tr('Fichier enregistré dans tes téléchargements.')) }}>{tr('télécharger')}</button>
          {done && <button className="btn-s" onClick={() => void copy()}>{tr('copier le code')}</button>}
        </div>
        {!done && (
          <div className="backup__row">
            <button className="welcome__later" onClick={onClose}>{tr('plus tard')}</button>
            <button className="welcome__later" onClick={() => { backupOff(); onClose() }}>{tr('ne plus me le rappeler')}</button>
          </div>
        )}
        <div className="backup__note">{tr('Le code garde ta partie telle qu’elle est maintenant, pseudo compris. Garde-le pour toi, et refais-en un de temps en temps.')}</div>
      </div>
    </div>
  )
}
